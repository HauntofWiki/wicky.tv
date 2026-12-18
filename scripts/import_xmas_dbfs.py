#!/usr/bin/env python3
"""
One-time import of legacy FoxPro DBFs into the modern Xmas Proggy schema.

Usage:
    DATABASE_URL=sqlite:///./xmas_import_test.db python scripts/import_xmas_dbfs.py
    DATABASE_URL=postgresql://wicky:... python scripts/import_xmas_dbfs.py

This script:
1. Creates the Xmas tables if they don't exist.
2. Imports xmasroster.DBF as participants (optional, for modern events).
3. Imports xmaslist.DBF gifts into a historical event (year/holiday from args).

For historical imports, participant links are left NULL and only display names
are preserved, so real wicky.tv accounts are not required.
"""
import os
import sys
from datetime import datetime
from pathlib import Path

from dbfread import DBF

# Allow importing from the backend package
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

# Import base models so users/posts tables are registered before create_all
import app.models  # noqa: F401
from app.database import Base, engine, SessionLocal
from app.models_xmas import XmasEvent, XmasGift


LEGACY_DIR = Path("/mnt/storage/dad-estate/staging/proggy-investigation/xmas-web-data")


def normalize_name(name: str) -> str:
    if name is None:
        return ""
    return name.strip()


def import_historical_event(holiday: str = "Christmas", year: int = 2025, admin_user_id: int = 1):
    db = SessionLocal()
    try:
        # 1. Create event
        event = db.query(XmasEvent).filter_by(holiday=holiday, year=year).first()
        if event:
            print(f"Event {holiday} {year} already exists (id={event.id}). Skipping creation.")
        else:
            event = XmasEvent(
                holiday=holiday,
                year=year,
                status="closed",
                created_by_user_id=admin_user_id,
            )
            db.add(event)
            db.flush()
            print(f"Created event {holiday} {year} (id={event.id})")

        # 2. Import gifts from xmaslist.DBF
        gifts_path = LEGACY_DIR / "xmaslist.DBF"
        if not gifts_path.exists():
            print(f"WARNING: {gifts_path} not found.")
            return

        table = DBF(str(gifts_path), ignore_missing_memofile=True)
        added = 0
        skipped = 0
        for rec in table:
            giftno = rec.get("GIFTNO")
            recipient = normalize_name(rec.get("RECIPIENT") or "")
            altrec = normalize_name(rec.get("ALTREC") or "")
            giver = normalize_name(rec.get("GIVER") or "")
            desc = normalize_name(rec.get("DESC") or "")
            altgiver = normalize_name(rec.get("ALTGIVER") or "")
            given = rec.get("GIVEN")

            to_name = altrec if altrec else recipient
            from_name = altgiver if altgiver else giver

            if not to_name and not from_name and not desc:
                skipped += 1
                continue

            gift = XmasGift(
                event_id=event.id,
                to_display_name=to_name,
                from_display_name=from_name,
                description=desc,
                is_secret_santa=bool(altgiver and "secret" in altgiver.lower()),
                is_opened=bool(given),
                opened_order=int(giftno) if giftno and not bool(given) else None,
                opened_at=datetime.utcnow() if bool(given) else None,
            )
            db.add(gift)
            added += 1

        db.commit()
        print(f"Imported {added} gifts, skipped {skipped} empty rows.")
        print(f"Total gifts in event {event.id}: {db.query(XmasGift).filter_by(event_id=event.id).count()}")

    finally:
        db.close()


def main():
    print(f"Using database: {engine.url}")
    Base.metadata.create_all(bind=engine)
    print("Ensured Xmas tables exist.")

    admin_user_id = int(os.environ.get("ADMIN_USER_ID", "1"))
    holiday = os.environ.get("HOLIDAY", "Christmas")
    year = int(os.environ.get("YEAR", "2025"))

    import_historical_event(holiday=holiday, year=year, admin_user_id=admin_user_id)


if __name__ == "__main__":
    main()
