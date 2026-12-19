import random
from datetime import datetime
from typing import List, Optional
from sqlalchemy.orm import Session

from app.models_xmas import XmasDraw, XmasEvent, XmasGift, XmasLotteryTicket, XmasParticipant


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


def seed_lottery_tickets(db: Session, event: XmasEvent) -> int:
    """
    Pre-seed winning rounds for the event. If lottery_total is 0, clear tickets.
    Distributes tickets pseudo-randomly across the unopened gifts so all are
    guaranteed awarded by the end of the event.
    """
    # Clear any existing unredeemed tickets for this event.
    db.query(XmasLotteryTicket).filter(
        XmasLotteryTicket.event_id == event.id,
        XmasLotteryTicket.is_awarded == False,
    ).delete(synchronize_session=False)

    total = event.lottery_total or 0
    if total <= 0:
        db.commit()
        return 0

    unopened_count = (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event.id, XmasGift.is_opened == False)
        .count()
    )
    if unopened_count <= 0:
        db.commit()
        return 0

    available_rounds = list(range(1, unopened_count + 1))
    random.shuffle(available_rounds)
    winning_rounds = sorted(available_rounds[:total])

    for ticket_number, round_number in enumerate(winning_rounds, start=1):
        ticket = XmasLotteryTicket(
            event_id=event.id,
            ticket_number=ticket_number,
            round_number=round_number,
            is_awarded=False,
        )
        db.add(ticket)

    db.commit()
    return len(winning_rounds)


def _find_participant_by_name(db: Session, event_id: int, name: str) -> Optional[XmasParticipant]:
    if not name:
        return None
    name_lower = name.lower()
    participants = (
        db.query(XmasParticipant)
        .filter(XmasParticipant.event_id == event_id)
        .all()
    )
    for p in participants:
        if p.nickname and p.nickname.lower() == name_lower:
            return p
        if p.user and p.user.display_name and p.user.display_name.lower() == name_lower:
            return p
        if p.user and p.user.username and p.user.username.lower() == name_lower:
            return p
    return None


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

    # Check for a pre-seeded lottery ticket for this round.
    ticket = (
        db.query(XmasLotteryTicket)
        .filter(
            XmasLotteryTicket.event_id == event.id,
            XmasLotteryTicket.round_number == round_number,
            XmasLotteryTicket.is_awarded == False,
        )
        .first()
    )
    if ticket:
        winner = _find_participant_by_name(db, event.id, gift.to_display_name)
        ticket.is_awarded = True
        ticket.awarded_at = datetime.utcnow()
        ticket.awarded_to_participant_id = winner.id if winner else None
        db.add(ticket)
        draw.lottery_ticket_id = ticket.id

    db.add(draw)
    db.commit()
    db.refresh(draw)
    return draw
