#!/usr/bin/env python3
"""Add status_message column to xmas_participants."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from sqlalchemy import text
from app.database import engine


def run():
    statements = [
        "ALTER TABLE xmas_participants ADD COLUMN IF NOT EXISTS status_message VARCHAR(60);",
    ]
    with engine.begin() as conn:
        for stmt in statements:
            print(f"Running: {stmt}")
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    run()
