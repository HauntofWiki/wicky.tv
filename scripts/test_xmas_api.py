#!/usr/bin/env python3
"""
Quick integration test of the Xmas API endpoints.

Usage:
    DATABASE_URL=sqlite:///./xmas_api_test.db ADMIN_PASSWORD=admin python scripts/test_xmas_api.py
"""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from fastapi.testclient import TestClient

os.environ.setdefault("DATABASE_URL", "sqlite:///./xmas_api_test.db")
os.environ.setdefault("SECRET_KEY", "test-secret")
os.environ.setdefault("ADMIN_PASSWORD", "admin")

from app.auth import hash_password
from app.database import Base, SessionLocal, engine
from app.models import User
from app.main import app

client = TestClient(app)


def make_admin():
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.username == "xmasadmin").first()
        if existing:
            db.delete(existing)
            db.commit()
        user = User(
            username="xmasadmin",
            email="xmasadmin@wicky.tv",
            password_hash=hash_password("admin"),
            display_name="Xmas Admin",
            is_admin=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user.id
    finally:
        db.close()


def login():
    resp = client.post("/api/auth/login", json={"username": "xmasadmin", "password": "admin"})
    assert resp.status_code == 200, resp.text
    return resp.cookies["session_id"]


def main():
    Base.metadata.create_all(bind=engine)
    make_admin()
    client.cookies.set("session_id", login())

    # Create event
    resp = client.post("/api/xmas/events", json={"holiday": "Christmas", "year": 2026})
    assert resp.status_code == 200, resp.text
    event = resp.json()
    print("Created event:", event["id"], event["holiday"], event["year"])

    # Join event
    resp = client.post(f"/api/xmas/events/{event['id']}/join", json={"nickname": "Santa"})
    assert resp.status_code == 200, resp.text
    participant = resp.json()
    print("Joined as:", participant["nickname"])

    # Add gifts
    for i in range(5):
        resp = client.post(
            f"/api/xmas/events/{event['id']}/gifts",
            json={
                "to_display_name": f"Recipient {i % 3}",
                "from_display_name": participant["nickname"],
                "description": f"Gift number {i}",
                "is_secret_santa": False,
            },
        )
        assert resp.status_code == 200, resp.text
    print("Added 5 gifts")

    # List gifts
    resp = client.get(f"/api/xmas/events/{event['id']}/gifts")
    assert resp.status_code == 200, resp.text
    gifts = resp.json()
    print(f"Listed {len(gifts)} gifts")

    # Draw 3 gifts
    for _ in range(3):
        resp = client.post(f"/api/xmas/events/{event['id']}/draw")
        assert resp.status_code == 200, resp.text
        draw = resp.json()
        print("Drew:", draw["to_display_name"], "-", draw["description"], "opened:", draw["is_opened"])

    # List draws
    resp = client.get(f"/api/xmas/events/{event['id']}/draws")
    assert resp.status_code == 200, resp.text
    draws = resp.json()
    print(f"Total draws recorded: {len(draws)}")

    print("\nAll tests passed!")


if __name__ == "__main__":
    main()
