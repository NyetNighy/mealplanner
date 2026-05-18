#!/bin/bash
# Meal Planner — startup script
# Usage: ./run.sh [port]

PORT=${1:-5001}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

source .venv/bin/activate

export FLASK_APP=app/backend.py
export FLASK_ENV=production

exec python3 app/backend.py