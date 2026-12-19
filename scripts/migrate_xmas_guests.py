#!/usr/bin/env python3
"""Add guest participant support to xmas_participants."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from sqlalchemy import text
from app.database import engine


def run():
    statements = [
        "ALTER TABLE xmas_participants ALTER COLUMN user_id DROP NOT NULL;",
        "ALTER TABLE xmas_participants ADD COLUMN IF NOT EXISTS is_guest BOOLEAN DEFAULT FALSE;",
        "ALTER TABLE xmas_participants ADD COLUMN IF NOT EXISTS guest_session VARCHAR(64);",
        "CREATE INDEX IF NOT EXISTS idx_xmas_participants_guest_session ON xmas_participants(guest_session);",
        "ALTER TABLE xmas_participants DROP CONSTRAINT IF EXISTS uq_xmas_participant_event_user;",
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_xmas_participant_event_user ON xmas_participants(event_id, user_id) WHERE user_id IS NOT NULL;",
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_xmas_participant_event_guest ON xmas_participants(event_id, guest_session) WHERE guest_session IS NOT NULL;",
    ]
    with engine.begin() as conn:
        for stmt in statements:
            print(f"Running: {stmt}")
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    run()
