from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import hashlib
import secrets
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
import httpx
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============== Models ==============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    role: str = "trader"  # trader or lp
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    session_id: str
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Order(BaseModel):
    model_config = ConfigDict(extra="ignore")
    order_id: str = Field(default_factory=lambda: f"ord_{uuid.uuid4().hex[:12]}")
    user_id: str
    # Public fields (revealed)
    base_asset: str  # e.g., ETH
    quote_asset: str  # e.g., USDC
    side: str  # buy or sell
    
    # Private fields (hidden via ZK)
    amount: float  # Hidden from LPs until execution
    price_limit: Optional[float] = None  # Optional limit price
    
    # ZK proof fields
    commitment_hash: str  # Hash of (amount + salt)
    salt: str  # Random salt for commitment
    zk_proof: Optional[str] = None  # ZK proof (Groth16 or SHA256)
    proof_source: str = "server_sha256"  # client_groth16 or server_sha256
    
    # On-chain options
    on_chain: bool = False  # Whether deposited to smart contract
    tx_hash: Optional[str] = None  # On-chain transaction hash
    
    # Status
    status: str = "pending"  # pending, active, matched, executed, revealed, cancelled
    matched_bid_id: Optional[str] = None
    executed_at: Optional[datetime] = None
    revealed_at: Optional[datetime] = None
    
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Bid(BaseModel):
    model_config = ConfigDict(extra="ignore")
    bid_id: str = Field(default_factory=lambda: f"bid_{uuid.uuid4().hex[:12]}")
    order_id: str
    lp_user_id: str
    lp_name: str
    
    # Bid details
    bid_price: float  # Price offered by LP
    max_amount: float  # Max amount LP can fill
    
    # Status
    status: str = "pending"  # pending, accepted, rejected, executed
    
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============== Request/Response Models ==============

class CreateOrderRequest(BaseModel):
    base_asset: str
    quote_asset: str
    side: str
    amount: float
    price_limit: Optional[float] = None
    # Optional client-side ZK proof
    commitment_hash: Optional[str] = None
    salt: Optional[str] = None
    zk_proof: Optional[str] = None
    # On-chain options
    on_chain: bool = False

class CreateBidRequest(BaseModel):
    order_id: str
    bid_price: float
    max_amount: float

class ExecuteOrderRequest(BaseModel):
    order_id: str
    bid_id: str

class UpdateRoleRequest(BaseModel):
    role: str

# ============== Helper Functions ==============

def generate_commitment(amount: float, salt: str) -> str:
    """Generate a ZK commitment hash for the order amount"""
    data = f"{amount}:{salt}"
    return hashlib.sha256(data.encode()).hexdigest()

def generate_zk_proof(amount: float, salt: str, commitment: str) -> str:
    """Simulate ZK proof generation (in production, use Aztec SDK)"""
    # This simulates a ZK proof that proves knowledge of amount without revealing it
    proof_data = f"zk_proof:{commitment}:{secrets.token_hex(16)}"
    return hashlib.sha256(proof_data.encode()).hexdigest()

def verify_zk_proof(amount: float, salt: str, commitment: str, proof: str) -> bool:
    """Verify the ZK proof (simplified simulation)"""
    expected_commitment = generate_commitment(amount, salt)
    return expected_commitment == commitment

async def get_current_user(request: Request) -> User:
    """Get current user from session token"""
    # Try cookie first
    session_token = request.cookies.get("session_token")
    
    # Fall back to Authorization header
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Find session
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    # Check expiry
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    # Get user
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    
    return User(**user_doc)

# ============== Auth Endpoints ==============

@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id from Emergent Auth for session token"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Call Emergent Auth to get user data
    async with httpx.AsyncClient() as client:
        auth_response = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session_id")
        
        user_data = auth_response.json()
    
    # Check if user exists
    existing_user = await db.users.find_one(
        {"email": user_data["email"]},
        {"_id": 0}
    )
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user info
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": user_data["name"],
                "picture": user_data.get("picture")
            }}
        )
    else:
        # Create new user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        new_user = {
            "user_id": user_id,
            "email": user_data["email"],
            "name": user_data["name"],
            "picture": user_data.get("picture"),
            "role": "trader",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(new_user)
    
    # Create session
    session_token = user_data.get("session_token", secrets.token_urlsafe(32))
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    
    session_doc = {
        "session_id": str(uuid.uuid4()),
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Remove old sessions for this user
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.user_sessions.insert_one(session_doc)
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    # Get user for response
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    
    return {"user": user_doc, "session_token": session_token}

@api_router.get("/auth/me")
async def get_me(user: User = Depends(get_current_user)):
    """Get current authenticated user"""
    return user.model_dump()

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_many({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.put("/auth/role")
async def update_role(data: UpdateRoleRequest, user: User = Depends(get_current_user)):
    """Update user role"""
    if data.role not in ["trader", "lp"]:
        raise HTTPException(status_code=400, detail="Invalid role")
    
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"role": data.role}}
    )
    
    return {"message": "Role updated", "role": data.role}

# ============== Order Endpoints ==============

@api_router.post("/orders")
async def create_order(data: CreateOrderRequest, user: User = Depends(get_current_user)):
    """Create a new blind order with ZK commitment"""
    # Use client-provided ZK proof if available, otherwise generate server-side
    if data.commitment_hash and data.salt and data.zk_proof:
        # Client provided ZK proof (real cryptographic proof)
        commitment = data.commitment_hash
        salt = data.salt
        zk_proof = data.zk_proof
        proof_source = "client_groth16"
    else:
        # Fallback: Generate server-side (simplified)
        salt = secrets.token_hex(16)
        commitment = generate_commitment(data.amount, salt)
        zk_proof = generate_zk_proof(data.amount, salt, commitment)
        proof_source = "server_sha256"
    
    order = Order(
        user_id=user.user_id,
        base_asset=data.base_asset.upper(),
        quote_asset=data.quote_asset.upper(),
        side=data.side,
        amount=data.amount,
        price_limit=data.price_limit,
        commitment_hash=commitment,
        salt=salt,
        zk_proof=zk_proof,
        proof_source=proof_source,
        on_chain=data.on_chain,
        status="active"
    )
    
    order_dict = order.model_dump()
    order_dict['created_at'] = order_dict['created_at'].isoformat()
    
    await db.orders.insert_one(order_dict)
    
    # Return order without private fields for confirmation
    return {
        "order_id": order.order_id,
        "base_asset": order.base_asset,
        "quote_asset": order.quote_asset,
        "side": order.side,
        "commitment_hash": order.commitment_hash,
        "zk_proof": order.zk_proof,
        "proof_source": proof_source,
        "on_chain": order.on_chain,
        "status": order.status,
        "created_at": order.created_at.isoformat()
    }

@api_router.get("/orders")
async def get_user_orders(user: User = Depends(get_current_user)):
    """Get all orders for the current user"""
    orders = await db.orders.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return orders

@api_router.get("/orders/{order_id}")
async def get_order(order_id: str, user: User = Depends(get_current_user)):
    """Get a specific order"""
    order = await db.orders.find_one(
        {"order_id": order_id},
        {"_id": 0}
    )
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # If user is the owner, return full details
    if order["user_id"] == user.user_id:
        return order
    
    # If user is LP, return only public fields
    return {
        "order_id": order["order_id"],
        "base_asset": order["base_asset"],
        "quote_asset": order["quote_asset"],
        "side": order["side"],
        "commitment_hash": order["commitment_hash"],
        "zk_proof": order["zk_proof"],
        "status": order["status"],
        "created_at": order["created_at"],
        # Hidden fields shown as encrypted
        "amount": "HIDDEN (ZK Protected)",
        "price_limit": "HIDDEN (ZK Protected)"
    }

@api_router.get("/orders/active/all")
async def get_active_orders(user: User = Depends(get_current_user)):
    """Get all active orders (for LPs to bid on)"""
    orders = await db.orders.find(
        {"status": "active"},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    # Return only public fields for blind orders
    public_orders = []
    for order in orders:
        public_order = {
            "order_id": order["order_id"],
            "base_asset": order["base_asset"],
            "quote_asset": order["quote_asset"],
            "side": order["side"],
            "commitment_hash": order["commitment_hash"],
            "zk_proof": order["zk_proof"],
            "status": order["status"],
            "created_at": order["created_at"],
            "is_owner": order["user_id"] == user.user_id
        }
        public_orders.append(public_order)
    
    return public_orders

# ============== Bid Endpoints ==============

@api_router.post("/bids")
async def create_bid(data: CreateBidRequest, user: User = Depends(get_current_user)):
    """Create a bid on an order"""
    # Check order exists and is active
    order = await db.orders.find_one(
        {"order_id": data.order_id},
        {"_id": 0}
    )
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    if order["status"] != "active":
        raise HTTPException(status_code=400, detail="Order is not active")
    
    if order["user_id"] == user.user_id:
        raise HTTPException(status_code=400, detail="Cannot bid on your own order")
    
    bid = Bid(
        order_id=data.order_id,
        lp_user_id=user.user_id,
        lp_name=user.name,
        bid_price=data.bid_price,
        max_amount=data.max_amount,
        status="pending"
    )
    
    bid_dict = bid.model_dump()
    bid_dict['created_at'] = bid_dict['created_at'].isoformat()
    
    await db.bids.insert_one(bid_dict)
    
    # Return the serializable version
    return {
        "bid_id": bid.bid_id,
        "order_id": bid.order_id,
        "lp_user_id": bid.lp_user_id,
        "lp_name": bid.lp_name,
        "bid_price": bid.bid_price,
        "max_amount": bid.max_amount,
        "status": bid.status,
        "created_at": bid.created_at.isoformat()
    }

@api_router.get("/bids/order/{order_id}")
async def get_order_bids(order_id: str, user: User = Depends(get_current_user)):
    """Get all bids for an order"""
    order = await db.orders.find_one({"order_id": order_id}, {"_id": 0})
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # Only order owner can see all bids
    if order["user_id"] != user.user_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    bids = await db.bids.find(
        {"order_id": order_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return bids

@api_router.get("/bids/my")
async def get_my_bids(user: User = Depends(get_current_user)):
    """Get all bids placed by current user"""
    bids = await db.bids.find(
        {"lp_user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return bids

# ============== Execution Endpoints ==============

@api_router.post("/orders/execute")
async def execute_order(data: ExecuteOrderRequest, user: User = Depends(get_current_user)):
    """Execute an order by accepting a bid"""
    order = await db.orders.find_one(
        {"order_id": data.order_id},
        {"_id": 0}
    )
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    if order["user_id"] != user.user_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    if order["status"] != "active":
        raise HTTPException(status_code=400, detail="Order is not active")
    
    bid = await db.bids.find_one(
        {"bid_id": data.bid_id},
        {"_id": 0}
    )
    
    if not bid:
        raise HTTPException(status_code=404, detail="Bid not found")
    
    if bid["order_id"] != data.order_id:
        raise HTTPException(status_code=400, detail="Bid does not match order")
    
    now = datetime.now(timezone.utc)
    
    # Update order status
    await db.orders.update_one(
        {"order_id": data.order_id},
        {"$set": {
            "status": "executed",
            "matched_bid_id": data.bid_id,
            "executed_at": now.isoformat()
        }}
    )
    
    # Update bid status
    await db.bids.update_one(
        {"bid_id": data.bid_id},
        {"$set": {"status": "executed"}}
    )
    
    # Reject other bids
    await db.bids.update_many(
        {"order_id": data.order_id, "bid_id": {"$ne": data.bid_id}},
        {"$set": {"status": "rejected"}}
    )
    
    return {
        "message": "Order executed successfully",
        "order_id": data.order_id,
        "bid_id": data.bid_id,
        "executed_at": now.isoformat()
    }

@api_router.post("/orders/{order_id}/reveal")
async def reveal_order(order_id: str, user: User = Depends(get_current_user)):
    """Reveal the hidden order details after execution"""
    order = await db.orders.find_one(
        {"order_id": order_id},
        {"_id": 0}
    )
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    if order["user_id"] != user.user_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    if order["status"] != "executed":
        raise HTTPException(status_code=400, detail="Order must be executed before reveal")
    
    now = datetime.now(timezone.utc)
    
    # Verify the ZK proof
    is_valid = verify_zk_proof(
        order["amount"],
        order["salt"],
        order["commitment_hash"],
        order["zk_proof"]
    )
    
    if not is_valid:
        raise HTTPException(status_code=400, detail="ZK proof verification failed")
    
    # Update order status to revealed
    await db.orders.update_one(
        {"order_id": order_id},
        {"$set": {
            "status": "revealed",
            "revealed_at": now.isoformat()
        }}
    )
    
    return {
        "message": "Order revealed successfully",
        "order_id": order_id,
        "revealed_data": {
            "amount": order["amount"],
            "price_limit": order["price_limit"],
            "base_asset": order["base_asset"],
            "quote_asset": order["quote_asset"],
            "side": order["side"]
        },
        "zk_verification": "VALID",
        "revealed_at": now.isoformat()
    }

@api_router.get("/orders/revealed/all")
async def get_revealed_orders(user: User = Depends(get_current_user)):
    """Get all revealed orders (public after execution)"""
    orders = await db.orders.find(
        {"status": "revealed"},
        {"_id": 0}
    ).sort("revealed_at", -1).to_list(100)
    
    return orders

# ============== Stats Endpoints ==============

@api_router.get("/stats")
async def get_stats(user: User = Depends(get_current_user)):
    """Get platform statistics"""
    total_orders = await db.orders.count_documents({})
    active_orders = await db.orders.count_documents({"status": "active"})
    executed_orders = await db.orders.count_documents({"status": "executed"})
    revealed_orders = await db.orders.count_documents({"status": "revealed"})
    total_bids = await db.bids.count_documents({})
    
    return {
        "total_orders": total_orders,
        "active_orders": active_orders,
        "executed_orders": executed_orders,
        "revealed_orders": revealed_orders,
        "total_bids": total_bids
    }

# ============== Health Check ==============

@api_router.get("/")
async def root():
    return {"message": "ZK Blind RFQ API", "status": "operational"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
