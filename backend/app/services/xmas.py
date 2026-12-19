import random
from datetime import datetime
from typing import List, Optional
from sqlalchemy.orm import Session

from app.models_xmas import XmasDraw, XmasEvent, XmasGift


SMART_RANDOM_SPREAD_LIMIT = 2


def pick_next_gift(db: Session, event: XmasEvent) -> Optional[XmasGift]:
    """
    Smart random: pick an unopened gift, but avoid letting any recipient
    get too far ahead of the others. Returns None if no gifts remain.
    """
    unopened: List[XmasGift] = (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event.id, XmasGift.is_opened == False)
        .all()
    )
    if not unopened:
        return None

    # Count opened gifts per recipient display name
    opened_counts = {}
    for gift in (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event.id, XmasGift.is_opened == True)
        .all()
    ):
        opened_counts[gift.to_display_name] = opened_counts.get(gift.to_display_name, 0) + 1

    min_opened = min(opened_counts.values()) if opened_counts else 0

    # Candidate pool: recipients not too far ahead
    candidates = []
    for gift in unopened:
        count = opened_counts.get(gift.to_display_name, 0)
        if count <= min_opened + SMART_RANDOM_SPREAD_LIMIT:
            candidates.append(gift)

    # Fallback: if constraints eliminate everyone (e.g., very skewed), use full pool
    pool = candidates if candidates else unopened
    return random.choice(pool)


def get_next_round_number(db: Session, event: XmasEvent) -> int:
    last = (
        db.query(XmasDraw)
        .filter(XmasDraw.event_id == event.id)
        .order_by(XmasDraw.round_number.desc())
        .first()
    )
    return (last.round_number + 1) if last else 1


def record_draw(db: Session, event: XmasEvent, gift: XmasGift) -> XmasDraw:
    round_number = get_next_round_number(db, event)

    gift.is_opened = True
    gift.opened_at = datetime.utcnow()
    gift.opened_order = round_number

    draw = XmasDraw(
        event_id=event.id,
        round_number=round_number,
        gift_id=gift.id,
    )
    db.add(draw)
    db.commit()
    db.refresh(draw)
    return draw
