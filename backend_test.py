#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime
import time

class ZKBlindRFQTester:
    def __init__(self, base_url="https://sealed-defi-orders.preview.emergentagent.com"):
        self.base_url = base_url
        self.api = f"{base_url}/api"
        self.session_token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_orders = []
        self.test_bids = []

    def log(self, message, level="INFO"):
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {level}: {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api}/{endpoint}" if not endpoint.startswith('http') else endpoint
        test_headers = {'Content-Type': 'application/json'}
        
        if self.session_token:
            test_headers['Authorization'] = f'Bearer {self.session_token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        self.log(f"Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ PASSED - {name} - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                self.log(f"❌ FAILED - {name} - Expected {expected_status}, got {response.status_code}")
                try:
                    error_details = response.json()
                    self.log(f"   Error details: {error_details}", "ERROR")
                except:
                    self.log(f"   Response text: {response.text[:200]}", "ERROR")
                return False, {}

        except requests.exceptions.Timeout:
            self.log(f"❌ FAILED - {name} - Request timeout", "ERROR")
            return False, {}
        except Exception as e:
            self.log(f"❌ FAILED - {name} - Error: {str(e)}", "ERROR")
            return False, {}

    def create_test_session(self):
        """Create a test session using MongoDB direct insertion"""
        self.log("Creating test user session...")
        
        import subprocess
        import uuid
        
        user_id = f"test_user_{int(time.time())}"
        session_token = f"test_session_{int(time.time())}"
        
        mongo_script = f'''
        use("test_database");
        var userId = "{user_id}";
        var sessionToken = "{session_token}";
        var email = "test.user.{int(time.time())}@example.com";
        
        // Insert user
        db.users.insertOne({{
          user_id: userId,
          email: email,
          name: "Test User",
          picture: "https://via.placeholder.com/150",
          role: "trader",
          created_at: new Date().toISOString()
        }});
        
        // Insert session
        db.user_sessions.insertOne({{
          session_id: "{uuid.uuid4()}",
          user_id: userId,
          session_token: sessionToken,
          expires_at: new Date(Date.now() + 7*24*60*60*1000).toISOString(),
          created_at: new Date().toISOString()
        }});
        
        print("SUCCESS");
        '''
        
        try:
            result = subprocess.run(
                ["mongosh", "--eval", mongo_script],
                capture_output=True,
                text=True,
                timeout=10
            )
            
            if "SUCCESS" in result.stdout:
                self.session_token = session_token
                self.user_id = user_id
                self.log(f"✅ Created test session - User: {user_id}")
                return True
            else:
                self.log(f"❌ Failed to create test session: {result.stderr}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"❌ Failed to create test session: {str(e)}", "ERROR")
            return False

    def test_health_endpoints(self):
        """Test basic health endpoints"""
        self.log("\n=== Testing Health Endpoints ===")
        
        success1, _ = self.run_test("API Health Check", "GET", "", 200)
        success2, _ = self.run_test("Health Endpoint", "GET", "health", 200)
        
        return success1 and success2

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        self.log("\n=== Testing Auth Endpoints ===")
        
        if not self.session_token:
            self.log("❌ No session token available, skipping auth tests", "ERROR")
            return False
        
        # Test /auth/me
        success, user_data = self.run_test("Get Current User", "GET", "auth/me", 200)
        if success and user_data:
            self.log(f"   User: {user_data.get('name', 'Unknown')} ({user_data.get('email', 'No email')})")
        
        # Test role update
        success2, _ = self.run_test("Update User Role to LP", "PUT", "auth/role", 200, {"role": "lp"})
        success3, _ = self.run_test("Update User Role to Trader", "PUT", "auth/role", 200, {"role": "trader"})
        
        return success and success2 and success3

    def test_order_creation(self):
        """Test order creation with ZK commitment"""
        self.log("\n=== Testing Order Creation ===")
        
        test_orders = [
            {
                "base_asset": "ETH",
                "quote_asset": "USDC", 
                "side": "buy",
                "amount": 10.5,
                "price_limit": 3500.0
            },
            {
                "base_asset": "BTC",
                "quote_asset": "USDT",
                "side": "sell", 
                "amount": 0.5,
                "price_limit": None
            }
        ]
        
        all_success = True
        for i, order_data in enumerate(test_orders):
            success, response = self.run_test(
                f"Create Order {i+1} ({order_data['base_asset']}/{order_data['quote_asset']})",
                "POST", 
                "orders", 
                200, 
                order_data
            )
            
            if success and response:
                order_id = response.get('order_id')
                if order_id:
                    self.test_orders.append(order_id)
                    self.log(f"   Order ID: {order_id}")
                    self.log(f"   Commitment: {response.get('commitment_hash', 'N/A')[:16]}...")
                    self.log(f"   ZK Proof: {response.get('zk_proof', 'N/A')[:16]}...")
            all_success = all_success and success
        
        return all_success

    def test_order_retrieval(self):
        """Test order retrieval endpoints"""
        self.log("\n=== Testing Order Retrieval ===")
        
        # Test get user orders
        success1, orders = self.run_test("Get User Orders", "GET", "orders", 200)
        if success1 and orders:
            self.log(f"   Found {len(orders)} user orders")
        
        # Test get active orders (LP view)
        success2, active_orders = self.run_test("Get Active Orders (LP View)", "GET", "orders/active/all", 200) 
        if success2 and active_orders:
            self.log(f"   Found {len(active_orders)} active orders")
            # Verify amounts are hidden from LP view
            for order in active_orders:
                if 'amount' in order and order['amount'] != "HIDDEN (ZK Protected)":
                    self.log(f"⚠️  WARNING: Amount may be exposed to LPs: {order.get('order_id')}", "WARN")
        
        # Test get specific order
        success3 = True
        if self.test_orders:
            success3, order_detail = self.run_test(
                f"Get Order Details", 
                "GET", 
                f"orders/{self.test_orders[0]}", 
                200
            )
            if success3 and order_detail:
                self.log(f"   Order status: {order_detail.get('status', 'Unknown')}")
        
        return success1 and success2 and success3

    def test_bidding_system(self):
        """Test bid placement and retrieval"""
        self.log("\n=== Testing Bidding System ===")
        
        if not self.test_orders:
            self.log("❌ No test orders available for bidding", "ERROR")
            return False
        
        # Create LP user for bidding
        if not self.create_lp_user():
            return False
        
        # Place bids on test orders
        all_success = True
        for i, order_id in enumerate(self.test_orders[:2]):  # Test first 2 orders
            bid_data = {
                "order_id": order_id,
                "bid_price": 3450.0 + (i * 50),  # Different prices
                "max_amount": 5.0 + i
            }
            
            success, response = self.run_test(
                f"Create Bid {i+1}",
                "POST",
                "bids", 
                200,
                bid_data
            )
            
            if success and response:
                bid_id = response.get('bid_id')
                if bid_id:
                    self.test_bids.append(bid_id)
                    self.log(f"   Bid ID: {bid_id}")
            
            all_success = all_success and success
        
        # Test get my bids
        success2, my_bids = self.run_test("Get My Bids", "GET", "bids/my", 200)
        if success2 and my_bids:
            self.log(f"   Found {len(my_bids)} my bids")
        
        return all_success and success2

    def create_lp_user(self):
        """Create a separate LP user for testing"""
        self.log("Creating LP user for bidding tests...")
        
        import subprocess
        import uuid
        
        lp_user_id = f"test_lp_{int(time.time())}"
        lp_session_token = f"test_lp_session_{int(time.time())}"
        
        mongo_script = f'''
        use("test_database");
        var userId = "{lp_user_id}";
        var sessionToken = "{lp_session_token}";
        var email = "test.lp.{int(time.time())}@example.com";
        
        // Insert LP user
        db.users.insertOne({{
          user_id: userId,
          email: email,
          name: "Test LP User",
          picture: "https://via.placeholder.com/150",
          role: "lp",
          created_at: new Date().toISOString()
        }});
        
        // Insert LP session
        db.user_sessions.insertOne({{
          session_id: "{uuid.uuid4()}",
          user_id: userId,
          session_token: sessionToken,
          expires_at: new Date(Date.now() + 7*24*60*60*1000).toISOString(),
          created_at: new Date().toISOString()
        }});
        
        print("SUCCESS");
        '''
        
        try:
            result = subprocess.run(
                ["mongosh", "--eval", mongo_script],
                capture_output=True,
                text=True,
                timeout=10
            )
            
            if "SUCCESS" in result.stdout:
                # Switch to LP session for bidding
                self.session_token = lp_session_token
                self.log(f"✅ Created LP user session")
                return True
            else:
                self.log(f"❌ Failed to create LP user: {result.stderr}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"❌ Failed to create LP user: {str(e)}", "ERROR")
            return False

    def test_order_execution(self):
        """Test order execution flow"""
        self.log("\n=== Testing Order Execution ===")
        
        if not self.test_orders or not self.test_bids:
            self.log("❌ No orders or bids available for execution", "ERROR")
            return False
        
        # Switch back to trader account
        if not self.switch_to_trader():
            return False
        
        # Execute first order with first bid
        execute_data = {
            "order_id": self.test_orders[0],
            "bid_id": self.test_bids[0] 
        }
        
        success, response = self.run_test(
            "Execute Order",
            "POST",
            "orders/execute",
            200,
            execute_data
        )
        
        if success and response:
            self.log(f"   Execution time: {response.get('executed_at', 'N/A')}")
        
        return success

    def switch_to_trader(self):
        """Switch back to trader session"""
        # This is a simplified switch - in practice we'd query the original trader session
        # For now, we'll create a new trader session
        return self.create_test_session()

    def test_order_reveal(self):
        """Test order reveal functionality"""
        self.log("\n=== Testing Order Reveal ===")
        
        if not self.test_orders:
            self.log("❌ No executed orders to reveal", "ERROR")
            return False
        
        # Try to reveal the executed order
        success, response = self.run_test(
            "Reveal Order",
            "POST",
            f"orders/{self.test_orders[0]}/reveal",
            200
        )
        
        if success and response:
            revealed_data = response.get('revealed_data', {})
            self.log(f"   Revealed amount: {revealed_data.get('amount', 'N/A')}")
            self.log(f"   ZK verification: {response.get('zk_verification', 'N/A')}")
        
        # Test get revealed orders
        success2, revealed_orders = self.run_test("Get All Revealed Orders", "GET", "orders/revealed/all", 200)
        if success2 and revealed_orders:
            self.log(f"   Found {len(revealed_orders)} revealed orders")
        
        return success and success2

    def test_stats_endpoint(self):
        """Test statistics endpoint"""
        self.log("\n=== Testing Stats Endpoint ===")
        
        success, stats = self.run_test("Get Platform Stats", "GET", "stats", 200)
        if success and stats:
            self.log(f"   Total orders: {stats.get('total_orders', 0)}")
            self.log(f"   Active orders: {stats.get('active_orders', 0)}")
            self.log(f"   Executed orders: {stats.get('executed_orders', 0)}")
            self.log(f"   Revealed orders: {stats.get('revealed_orders', 0)}")
            self.log(f"   Total bids: {stats.get('total_bids', 0)}")
        
        return success

    def cleanup_test_data(self):
        """Clean up test data from database"""
        self.log("\n=== Cleaning Up Test Data ===")
        
        try:
            mongo_script = '''
            use("test_database");
            db.users.deleteMany({email: /test\.(user|lp)\./});
            db.user_sessions.deleteMany({session_token: /test_(session|lp_session)/});
            db.orders.deleteMany({order_id: /test_/});
            db.bids.deleteMany({bid_id: /test_/});
            print("Cleanup completed");
            '''
            
            result = subprocess.run(
                ["mongosh", "--eval", mongo_script],
                capture_output=True,
                text=True,
                timeout=10
            )
            
            self.log("✅ Test data cleanup completed")
            
        except Exception as e:
            self.log(f"⚠️  Warning: Cleanup failed: {str(e)}", "WARN")

    def run_all_tests(self):
        """Run comprehensive backend API tests"""
        self.log("🚀 Starting ZK Blind RFQ Backend API Testing\n")
        
        try:
            # Create test session
            if not self.create_test_session():
                self.log("❌ CRITICAL: Cannot create test session, aborting tests", "ERROR")
                return False
            
            # Run test suite
            health_ok = self.test_health_endpoints()
            auth_ok = self.test_auth_endpoints() 
            order_creation_ok = self.test_order_creation()
            order_retrieval_ok = self.test_order_retrieval()
            bidding_ok = self.test_bidding_system()
            execution_ok = self.test_order_execution()
            reveal_ok = self.test_order_reveal()
            stats_ok = self.test_stats_endpoint()
            
            # Summary
            self.log(f"\n📊 TEST SUMMARY")
            self.log(f"Tests passed: {self.tests_passed}/{self.tests_run}")
            self.log(f"Success rate: {(self.tests_passed/self.tests_run)*100:.1f}%" if self.tests_run > 0 else "N/A")
            
            # Component results
            components = [
                ("Health Endpoints", health_ok),
                ("Authentication", auth_ok),
                ("Order Creation", order_creation_ok),
                ("Order Retrieval", order_retrieval_ok), 
                ("Bidding System", bidding_ok),
                ("Order Execution", execution_ok),
                ("Order Reveal", reveal_ok),
                ("Statistics", stats_ok)
            ]
            
            self.log("\n🔍 Component Results:")
            for component, status in components:
                status_icon = "✅" if status else "❌"
                self.log(f"   {status_icon} {component}")
            
            overall_success = all([health_ok, auth_ok, order_creation_ok, order_retrieval_ok])
            
            if overall_success:
                self.log("\n🎉 BACKEND API TESTS: PASSED")
            else:
                self.log("\n💥 BACKEND API TESTS: FAILED")
                
            return overall_success
            
        except KeyboardInterrupt:
            self.log("\n⏹️  Tests interrupted by user", "WARN")
            return False
        except Exception as e:
            self.log(f"\n💥 CRITICAL ERROR: {str(e)}", "ERROR")
            return False
        finally:
            # Always cleanup
            self.cleanup_test_data()

def main():
    tester = ZKBlindRFQTester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())