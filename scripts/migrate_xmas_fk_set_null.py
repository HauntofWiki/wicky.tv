#!/usr/bin/env python3
"""Set XmasGift participant FKs to ON DELETE SET NULL."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from sqlalchemy import text
from app.database import engine


def run():
    statements = [
        "ALTER TABLE xmas_gifts DROP CONSTRAINT IF EXISTS xmas_gifts_to_participant_id_fkey;",
        "ALTER TABLE xmas_gifts DROP CONSTRAINT IF EXISTS xmas_gifts_from_participant_id_fkey;",
        "ALTER TABLE xmas_gifts ADD CONSTRAINT xmas_gifts_to_participant_id_fkey FOREIGN KEY (to_participant_id) REFERENCES xmas_participants(id) ON DELETE SET NULL;",
        "ALTER TABLE xmas_gifts ADD CONSTRAINT xmas_gifts_from_participant_id_fkey FOREIGN KEY (from_participant_id) REFERENCES xmas_participants(id) ON DELETE SET NULL;",
    ]
    with engine.begin() as conn:
        for stmt in statements:
            print(f"Running: {stmt}")
            conn.execute(text(stmt))
    print("Done.")


if __name__ == "__main__":
    run()
