#!/usr/bin/env python3

import requests
import time

def test_execution_flow():
    # Use existing sessions
    trader_token = 'test_trader_session_1773930972'
    lp_token = 'test_lp_session_1773931048'

    headers_trader = {'Authorization': f'Bearer {trader_token}', 'Content-Type': 'application/json'}
    headers_lp = {'Authorization': f'Bearer {lp_token}', 'Content-Type': 'application/json'}

    base_url = 'https://sealed-defi-orders.preview.emergentagent.com/api'

    print('🔄 Testing Complete Order Execution Flow...')

    # 1. Trader creates order
    order_data = {
        'base_asset': 'ETH',
        'quote_asset': 'USDC',
        'side': 'buy',
        'amount': 2.5,
        'price_limit': 3400.0
    }

    order_response = requests.post(f'{base_url}/orders', json=order_data, headers=headers_trader)
    if order_response.status_code == 200:
        order = order_response.json()
        order_id = order['order_id']
        print(f'✅ Order created: {order_id}')
        print(f'   Pair: {order["base_asset"]}/{order["quote_asset"]}')
        print(f'   Side: {order["side"]}')
        print(f'   Commitment: {order["commitment_hash"][:20]}...')
        
        # 2. LP places bid
        bid_data = {
            'order_id': order_id,
            'bid_price': 3390.0,
            'max_amount': 5.0
        }
        
        bid_response = requests.post(f'{base_url}/bids', json=bid_data, headers=headers_lp)
        if bid_response.status_code == 200:
            bid = bid_response.json()
            bid_id = bid['bid_id']
            print(f'✅ Bid placed: {bid_id}')
            print(f'   Price: ${bid["bid_price"]}')
            print(f'   Max Amount: {bid["max_amount"]}')
            
            # 3. Trader views bids
            bids_response = requests.get(f'{base_url}/bids/order/{order_id}', headers=headers_trader)
            if bids_response.status_code == 200:
                bids = bids_response.json()
                print(f'✅ Trader can see {len(bids)} bid(s) on their order')
                
                # 4. Trader executes order
                execute_data = {
                    'order_id': order_id,
                    'bid_id': bid_id
                }
                
                execute_response = requests.post(f'{base_url}/orders/execute', json=execute_data, headers=headers_trader)
                if execute_response.status_code == 200:
                    execution = execute_response.json()
                    print(f'✅ Order executed successfully!')
                    print(f'   Executed at: {execution["executed_at"]}')
                    
                    # 5. Trader reveals order
                    reveal_response = requests.post(f'{base_url}/orders/{order_id}/reveal', headers=headers_trader)
                    if reveal_response.status_code == 200:
                        reveal = reveal_response.json()
                        revealed_data = reveal['revealed_data']
                        print(f'✅ Order revealed successfully!')
                        print(f'   Revealed amount: {revealed_data["amount"]} {revealed_data["base_asset"]}')
                        print(f'   Price limit: ${revealed_data["price_limit"]}')
                        print(f'   ZK verification: {reveal["zk_verification"]}')
                        
                        # 6. Check revealed orders
                        revealed_response = requests.get(f'{base_url}/orders/revealed/all', headers=headers_trader)
                        if revealed_response.status_code == 200:
                            revealed_orders = revealed_response.json()
                            print(f'✅ Found {len(revealed_orders)} revealed orders publicly')
                        else:
                            print(f'❌ Failed to get revealed orders: {revealed_response.status_code}')
                    else:
                        print(f'❌ Failed to reveal order: {reveal_response.status_code} - {reveal_response.text}')
                else:
                    print(f'❌ Failed to execute order: {execute_response.status_code} - {execute_response.text}')
            else:
                print(f'❌ Failed to get order bids: {bids_response.status_code}')
        else:
            print(f'❌ Failed to place bid: {bid_response.status_code} - {bid_response.text}')
    else:
        print(f'❌ Failed to create order: {order_response.status_code} - {order_response.text}')

    print('\n📊 Final Stats:')
    stats_response = requests.get(f'{base_url}/stats', headers=headers_trader)
    if stats_response.status_code == 200:
        stats = stats_response.json()
        print(f'   Total orders: {stats["total_orders"]}')
        print(f'   Active orders: {stats["active_orders"]}')  
        print(f'   Executed orders: {stats["executed_orders"]}')
        print(f'   Revealed orders: {stats["revealed_orders"]}')
        print(f'   Total bids: {stats["total_bids"]}')
    else:
        print(f'❌ Failed to get stats: {stats_response.status_code}')

if __name__ == "__main__":
    test_execution_flow()