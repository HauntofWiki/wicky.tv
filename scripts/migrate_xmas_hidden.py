#!/usr/bin/env python3
"""Add is_hidden column to xmas_events."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from sqlalchemy import text
from app.database import engine


def run():
    statements = [
        "ALTER TABLE xmas_events ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT FALSE;",
    ]
    with engine.begin() as conn:
        for stmt in statements:
            print(f"Running: {stmt}")
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    run()
