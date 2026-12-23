#!/usr/bin/env python3
"""Duplicate an Xmas event and its gifts."""
import os
import random
import string
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from app.database import SessionLocal
from app.models import User  # noqa: F401 - registers User for relationships
from app.models_xmas import XmasEvent, XmasGift


def make_room_code():
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))


def duplicate_event(event_id: int, new_holiday: str, new_year: int, new_name: str = None):
    db = SessionLocal()
    try:
        source = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
        if not source:
            print(f"event {event_id} not found")
            return

        room = make_room_code()
        while db.query(XmasEvent).filter(XmasEvent.room_code == room).first():
            room = make_room_code()

        target = XmasEvent(
            holiday=new_holiday,
            year=new_year,
            status='draft',
            created_by_user_id=source.created_by_user_id,
            room_code=room,
            sound_url=source.sound_url,
            lottery_total=source.lottery_total,
            is_hidden=True,
        )
        db.add(target)
        db.flush()

        gifts = db.query(XmasGift).filter(XmasGift.event_id == event_id).all()
        for g in gifts:
            new_gift = XmasGift(
                event_id=target.id,
                recipient_name=g.recipient_name,
                to_display_name=g.to_display_name,
                from_display_name=g.from_display_name,
                description=g.description,
                image_url=g.image_url,
                is_secret_santa=g.is_secret_santa,
                from_participant_id=None,
            )
            db.add(new_gift)

        db.commit()
        print(f"created event {target.id}: {new_holiday} {new_year} (room {room}) with {len(gifts)} gifts")
    finally:
        db.close()


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--event", type=int, required=True)
    parser.add_argument("--holiday", required=True)
    parser.add_argument("--year", type=int, required=True)
    args = parser.parse_args()
    duplicate_event(args.event, args.holiday, args.year)
