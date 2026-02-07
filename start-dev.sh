#!/bin/bash

# VFX Shot Logger — start both backend and frontend servers.

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
VENV_PYTHON="$PROJECT_DIR/.venv/bin/python"

echo "🎬 Starting VFX Shot Logger..."
echo ""

# Kill any existing processes on ports 8000 and 3000
echo "🧹 Cleaning up existing processes..."
pkill -f "uvicorn main:app" 2>/dev/null || true
pkill -f "http.server 3000" 2>/dev/null || true
sleep 1
echo "✓ Cleanup complete"
echo ""

# Check if virtual environment exists
if [ ! -f "$VENV_PYTHON" ]; then
    echo "❌ Virtual environment not found at $VENV_PYTHON"
    echo "   Run: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt"
    exit 1
fi

# Start backend
echo "📡 Starting Backend Server (port 8000)..."
cd "$PROJECT_DIR"
$VENV_PYTHON -m uvicorn main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!
echo "✓ Backend started (PID $BACKEND_PID)"
echo ""

sleep 2

# Start frontend
echo "🌐 Starting Frontend Server (port 3000)..."
cd "$PROJECT_DIR/frontend"
python3 -m http.server 3000 &
FRONTEND_PID=$!
echo "✓ Frontend started (PID $FRONTEND_PID)"
echo ""

echo "============================================"
echo "  VFX Shot Logger is running!"
echo "============================================"
echo ""
echo "  Frontend: http://localhost:3000"
echo "  Backend:  http://localhost:8000"
echo "  API docs: http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers"
echo ""

cleanup() {
    echo ""
    echo "🛑 Shutting down..."
    pkill -P $$ 2>/dev/null || true
    wait 2>/dev/null || true
    echo "✓ All servers stopped"
    exit 0
}

trap cleanup SIGINT
wait $BACKEND_PID $FRONTEND_PID 2>/dev/null || true
