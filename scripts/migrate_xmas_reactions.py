#!/usr/bin/env python3
"""Add xmas_reactions table for lobby emoji reactions."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from sqlalchemy import text
from app.database import engine


def run():
    statements = [
        """
        CREATE TABLE IF NOT EXISTS xmas_reactions (
            id SERIAL PRIMARY KEY,
            event_id INTEGER NOT NULL REFERENCES xmas_events(id) ON DELETE CASCADE,
            participant_id INTEGER NOT NULL REFERENCES xmas_participants(id) ON DELETE CASCADE,
            emoji VARCHAR(16) NOT NULL,
            created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
        );
        """,
        "CREATE INDEX IF NOT EXISTS idx_xmas_reactions_event ON xmas_reactions(event_id);",
        "CREATE INDEX IF NOT EXISTS idx_xmas_reactions_created ON xmas_reactions(created_at DESC);",
    ]
    with engine.begin() as conn:
        for stmt in statements:
            print(f"Running: {stmt.strip().splitlines()[0]} ...")
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    run()
