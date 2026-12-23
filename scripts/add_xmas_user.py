#!/usr/bin/env python3
"""Add or update a single wicky.tv user for Xmas login."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from app.auth import hash_password
from app.database import SessionLocal
from app.models import User


def add_user(username: str, display_name: str, pin: str):
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.username == username).first()
        if user:
            user.password_hash = hash_password(pin)
            user.display_name = display_name
            print(f"updated {username} ({display_name})")
        else:
            user = User(
                username=username,
                email=f"{username}@xmas.local",
                password_hash=hash_password(pin),
                display_name=display_name,
                is_public=False,
            )
            db.add(user)
            print(f"created {username} ({display_name})")
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    add_user("nora", "Nora", "1234")
