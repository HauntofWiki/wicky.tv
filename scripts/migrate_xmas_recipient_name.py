#!/usr/bin/env python3
"""Add recipient_name column to xmas_gifts and backfill from to_display_name."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from sqlalchemy import text
from app.database import engine


def run():
    statements = [
        "ALTER TABLE xmas_gifts ADD COLUMN IF NOT EXISTS recipient_name VARCHAR(100);",
        "UPDATE xmas_gifts SET recipient_name = to_display_name WHERE recipient_name IS NULL OR recipient_name = '';",
        "ALTER TABLE xmas_gifts ALTER COLUMN recipient_name SET NOT NULL;",
    ]
    with engine.begin() as conn:
        for stmt in statements:
            print(f"Running: {stmt}")
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    run()
