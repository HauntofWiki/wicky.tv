#!/usr/bin/env python3
"""
One-time migration: add lottery_total column to xmas_events.
Run inside the backend container against the live database.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from sqlalchemy import text
from app.database import engine


def main():
    with engine.connect() as conn:
        result = conn.execute(
            text(
                "SELECT column_name FROM information_schema.columns "
                "WHERE table_name = 'xmas_events' AND column_name = 'lottery_total'"
            )
        )
        if result.fetchone():
            print("lottery_total column already exists")
            return

        conn.execute(
            text("ALTER TABLE xmas_events ADD COLUMN lottery_total INTEGER NOT NULL DEFAULT 0")
        )
        conn.commit()
        print("added lottery_total column")


if __name__ == "__main__":
    main()
