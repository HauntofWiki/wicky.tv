#!/usr/bin/env bash
# Demo script for the Xmas Proggy backend API.
# This starts a temporary dev server, creates an admin user, logs in,
# creates an event, adds gifts, and performs a smart-random draw.
#
# Usage from repo root:
#   ADMIN_PASSWORD=your-admin-password ./scripts/demo_xmas_api.sh

set -euo pipefail

PORT="${PORT:-8001}"
API="http://localhost:$PORT/api"
COOKIE_JAR=$(mktemp)
trap 'rm -f "$COOKIE_JAR"' EXIT

ADMIN_PASSWORD="${ADMIN_PASSWORD:-admin}"
DB_FILE="xmas_demo.db"
export DATABASE_URL="sqlite:///./$DB_FILE"
export SECRET_KEY="demo-secret"
export ADMIN_PASSWORD="$ADMIN_PASSWORD"

export PYTHONPATH="${PYTHONPATH:-}:$(pwd)/backend"

if [ -d "backend/.venv" ]; then
  PYTHON=backend/.venv/bin/python
elif [ -d ".venv" ]; then
  PYTHON=.venv/bin/python
else
  PYTHON=$(command -v python3 || command -v python)
fi

if ! "$PYTHON" -c "import fastapi" 2>/dev/null; then
  echo "==> FastAPI not found in $PYTHON; creating temporary venv..."
  TMP_VENV=$(mktemp -d)
  python3 -m venv "$TMP_VENV"
  "$TMP_VENV/bin/pip" install -r backend/requirements.txt >/dev/null
  PYTHON="$TMP_VENV/bin/python"
  trap 'kill "$SERVER_PID" 2>/dev/null || true; rm -f "$COOKIE_JAR" "$DB_FILE"; rm -rf "$TMP_VENV"' EXIT
fi

echo "==> Using Python: $PYTHON"

echo "==> Creating admin user in $DB_FILE..."
"$PYTHON" - "$ADMIN_PASSWORD" <<'PY'
import sys
from app.auth import hash_password
from app.database import Base, SessionLocal, engine
from app.models import User
Base.metadata.create_all(bind=engine)
db = SessionLocal()
username = "admin"
existing = db.query(User).filter(User.username == username).first()
if existing:
    db.delete(existing)
    db.commit()
user = User(
    username=username,
    email="admin@wicky.tv",
    password_hash=hash_password(sys.argv[1]),
    display_name="Admin",
    is_admin=True,
)
db.add(user)
db.commit()
db.close()
print("Admin user ready.")
PY

echo "==> Starting backend dev server..."
PYTHONPATH="$(pwd)/backend" "$PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port "$PORT" &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true; rm -f "$COOKIE_JAR" "$DB_FILE"' EXIT

# Wait for server
for i in {1..30}; do
  if curl -sf "$API/auth/me" >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

echo "==> Logging in as admin..."
curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$API/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"'"$ADMIN_PASSWORD"'"}' | "$PYTHON" -m json.tool || true

echo ""
echo "==> Creating 'Christmas 2026' event..."
EVENT=$(curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$API/xmas/events" \
  -H 'Content-Type: application/json' \
  -d '{"holiday":"Christmas","year":2026}')
echo "$EVENT" | "$PYTHON" -m json.tool
EVENT_ID=$(echo "$EVENT" | "$PYTHON" -c "import sys,json; print(json.load(sys.stdin)['id'])")

echo ""
echo "==> Joining event..."
curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$API/xmas/events/$EVENT_ID/join" \
  -H 'Content-Type: application/json' \
  -d '{"nickname":"Santa"}' | "$PYTHON" -m json.tool

echo ""
echo "==> Adding gifts..."
for i in 1 2 3 4 5; do
  RECIPIENT="Recipient $(( (i - 1) % 3 ))"
  curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$API/xmas/events/$EVENT_ID/gifts" \
    -H 'Content-Type: application/json' \
    -d "{\"to_display_name\":\"$RECIPIENT\",\"from_display_name\":\"Santa\",\"description\":\"Gift number $i\"}" | "$PYTHON" -m json.tool
done

echo ""
echo "==> Listing gifts..."
curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$API/xmas/events/$EVENT_ID/gifts" | "$PYTHON" -m json.tool

echo ""
echo "==> Drawing 3 gifts (smart random)..."
for _ in 1 2 3; do
  curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" -X POST "$API/xmas/events/$EVENT_ID/draw" | "$PYTHON" -m json.tool
done

echo ""
echo "==> Listing draw history..."
curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$API/xmas/events/$EVENT_ID/draws" | "$PYTHON" -m json.tool

echo ""
echo "==> Demo complete!"
