#!/bin/bash

echo "Starting GroceryShop Inventory Manager..."
echo ""

# Start the backend server in the background
echo "Starting backend server on port 3001..."
node server/index.js &
SERVER_PID=$!

# Wait a moment for the server to start
sleep 2

# Start the frontend dev server
echo "Starting frontend dev server on port 5173..."
npm run dev &
FRONTEND_PID=$!

echo ""
echo "========================================"
echo "Application started successfully!"
echo ""
echo "Frontend: http://localhost:5173"
echo "API:      http://localhost:3001"
echo ""
echo "Press Ctrl+C to stop both servers"
echo "========================================"

# Handle Ctrl+C to kill both processes
trap "kill $SERVER_PID $FRONTEND_PID; exit" INT

# Wait for both processes
wait
