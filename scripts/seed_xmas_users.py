#!/usr/bin/env python3
"""Seed wicky.tv users from the original xmasroster.DBF so family can log in
with their legacy name + 4-digit PIN.

Run inside the backend container with PYTHONPATH=/app.
"""
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from app.auth import hash_password
from app.database import SessionLocal
from app.models import User


ROSTER = [
    {"name": "Melissa", "alias": "Melissa", "pin": "1090"},
    {"name": "Cameron", "alias": "Cameron", "pin": "0764"},
    {"name": "Jennifer", "alias": "Jennifer", "pin": "0692"},
    {"name": "Jessica", "alias": "Jessica", "pin": "1086"},
    {"name": "Nathan", "alias": "Nathan", "pin": "0395"},
    {"name": "Rita", "alias": "Rita", "pin": "0744"},
    {"name": "Brett", "alias": "Brett", "pin": "0363"},
    {"name": "Sienna", "alias": "Sienna", "pin": "0497"},
    {"name": "Casey", "alias": "Casey", "pin": "0389"},
    {"name": "Richard", "alias": "Richard", "pin": "1086"},
    {"name": "Robert", "alias": "Robert", "pin": "0397"},
    {"name": "Brodee", "alias": "Brodee", "pin": "1086"},
    {"name": "Chris", "alias": "Chris", "pin": "1165"},
    {"name": "Carson", "alias": "Carson", "pin": "1234"},
    {"name": "Alyx", "alias": "Alyx", "pin": "1234"},
    {"name": "Harley", "alias": "Harley", "pin": "1234"},
    {"name": "Laura", "alias": "Laura", "pin": "0167"},
    {"name": "Olivia", "alias": "Olivia", "pin": "0422"},
    {"name": "The Bretts", "alias": "The Bretts", "pin": "0363"},
    {"name": "The Cams", "alias": "The Cams", "pin": "0764"},
    {"name": "Mom & Dad", "alias": "Mom & Dad", "pin": "0363"},
    {"name": "Charlotte", "alias": "Charlotte", "pin": "1123"},
    {"name": "GB", "alias": "Mr.GoodBar", "pin": "0585"},
    {"name": "Blake", "alias": "Blake", "pin": "0513"},
    {"name": "Carter", "alias": "Carter", "pin": "0615"},
    {"name": "Monte", "alias": "Monte", "pin": "0864"},
    {"name": "Jacky", "alias": "Jacky", "pin": "0123"},
    {"name": "William", "alias": "William", "pin": "0924"},
    {"name": "Amelia", "alias": "Amelia", "pin": "0524"},
]


def normalize_username(name: str) -> str:
    username = name.lower()
    username = re.sub(r"[^a-z0-9]+", "_", username)
    username = re.sub(r"_+", "_", username)
    username = username.strip("_")
    if len(username) < 2:
        username = "user_" + name
    return username[:32]


def seed():
    db = SessionLocal()
    try:
        created = 0
        updated = 0
        for entry in ROSTER:
            username = normalize_username(entry["name"])
            display_name = entry["alias"] or entry["name"]
            pin = entry["pin"]
            user = db.query(User).filter(User.username == username).first()
            if user:
                user.password_hash = hash_password(pin)
                if not user.display_name:
                    user.display_name = display_name
                updated += 1
                print(f"updated  {username} ({display_name})")
            else:
                user = User(
                    username=username,
                    email=f"{username}@xmas.local",
                    password_hash=hash_password(pin),
                    display_name=display_name,
                    is_public=False,
                )
                db.add(user)
                created += 1
                print(f"created  {username} ({display_name})")
        db.commit()
        print(f"\nDone. Created {created}, updated {updated}.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
