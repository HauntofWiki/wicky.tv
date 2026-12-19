import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_admin
from app.database import get_db
from app.models import User
from app.models_xmas import (
    XmasDraw,
    XmasEvent,
    XmasGift,
    XmasLotteryTicket,
    XmasParticipant,
)
from app.schemas_xmas import (
    XmasEventCreate,
    XmasEventOut,
    XmasEventUpdate,
    XmasGiftCreate,
    XmasGiftOut,
    XmasGiftUpdate,
    XmasParticipantCreate,
    XmasParticipantOut,
    XmasDrawOut,
)
from app.services.xmas import pick_next_gift, record_draw, seed_lottery_tickets
from app.storage import media_url, upload_file

router = APIRouter(prefix="/xmas", tags=["xmas"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB


# ---------------------------------------------------------------------------
# Events
# ---------------------------------------------------------------------------

@router.post("/events", response_model=XmasEventOut)
def create_event(
    data: XmasEventCreate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    event = XmasEvent(
        holiday=data.holiday,
        year=data.year,
        status="draft",
        created_by_user_id=user.id,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.get("/events", response_model=List[XmasEventOut])
def list_events(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Admins see all; users see events they participate in
    if user.is_admin:
        return db.query(XmasEvent).order_by(XmasEvent.created_at.desc()).all()
    return (
        db.query(XmasEvent)
        .join(XmasParticipant)
        .filter(XmasParticipant.user_id == user.id)
        .order_by(XmasEvent.created_at.desc())
        .all()
    )


@router.get("/events/current", response_model=XmasEventOut)
def get_current_event(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the current event: running first, then open, then the latest closed."""
    event = (
        db.query(XmasEvent)
        .filter(XmasEvent.status == "running")
        .order_by(XmasEvent.created_at.desc())
        .first()
    )
    if not event:
        event = (
            db.query(XmasEvent)
            .filter(XmasEvent.status == "open")
            .order_by(XmasEvent.created_at.desc())
            .first()
        )
    if not event:
        event = (
            db.query(XmasEvent)
            .filter(XmasEvent.status == "closed")
            .order_by(XmasEvent.created_at.desc())
            .first()
        )
    if not event:
        raise HTTPException(status_code=404, detail="No events found")
    return event


@router.get("/events/{event_id}", response_model=XmasEventOut)
def get_event(
    event_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, db)
    return event


@router.patch("/events/{event_id}", response_model=XmasEventOut)
def update_event(
    event_id: int,
    data: XmasEventUpdate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if data.status is not None:
        event.status = data.status
    if data.room_code is not None:
        event.room_code = data.room_code
    if data.sound_url is not None:
        event.sound_url = data.sound_url
    if data.lottery_total is not None:
        event.lottery_total = max(0, data.lottery_total)
        seed_lottery_tickets(db, event)
    db.commit()
    db.refresh(event)
    return event


@router.post("/events/{event_id}/reset")
def reset_event(
    event_id: int,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Reset an event: un-open all gifts, delete draws and lottery tickets, return to draft."""
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    db.query(XmasDraw).filter(XmasDraw.event_id == event_id).delete()
    db.query(XmasLotteryTicket).filter(XmasLotteryTicket.event_id == event_id).delete()
    db.query(XmasGift).filter(XmasGift.event_id == event_id).update(
        {
            "is_opened": False,
            "opened_order": None,
            "opened_at": None,
        },
        synchronize_session=False,
    )
    event.status = "draft"
    event.lottery_total = 0
    db.commit()
    db.refresh(event)
    return {"ok": True}


# ---------------------------------------------------------------------------
# Participants / joining
# ---------------------------------------------------------------------------

@router.post("/events/{event_id}/join", response_model=XmasParticipantOut)
def join_event(
    event_id: int,
    data: XmasParticipantCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    existing = (
        db.query(XmasParticipant)
        .filter(XmasParticipant.event_id == event_id, XmasParticipant.user_id == user.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Already joined this event")

    nickname = data.nickname or user.display_name or user.username
    participant = XmasParticipant(
        event_id=event_id,
        user_id=user.id,
        nickname=nickname,
        is_admin=user.is_admin,
    )
    db.add(participant)
    db.commit()
    db.refresh(participant)
    participant.username = user.username
    return participant


@router.get("/events/{event_id}/participants", response_model=List[XmasParticipantOut])
def list_participants(
    event_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, db)

    participants = (
        db.query(XmasParticipant)
        .filter(XmasParticipant.event_id == event_id)
        .all()
    )
    for p in participants:
        p.username = p.user.username
    return participants



# ---------------------------------------------------------------------------
# File upload (B2)
# ---------------------------------------------------------------------------

@router.post("/upload")
async def upload_image(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(400, "Only JPEG, PNG, GIF, and WebP images are allowed")

    content = await file.read()
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(400, "Image too large (max 5MB)")

    ext = "jpg"
    if file.filename and "." in file.filename:
        ext = file.filename.rsplit(".", 1)[-1].lower()
    key = f"xmas/{uuid.uuid4()}.{ext}"

    upload_file(content, key, content_type=file.content_type or "application/octet-stream")
    return {"key": key, "url": media_url(key)}


# ---------------------------------------------------------------------------
# Gifts
# ---------------------------------------------------------------------------

@router.get("/events/{event_id}/gifts", response_model=List[XmasGiftOut])
def list_gifts(
    event_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, db)
    return (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event_id)
        .order_by(XmasGift.created_at.asc())
        .all()
    )


@router.post("/events/{event_id}/gifts", response_model=XmasGiftOut)
def create_gift(
    event_id: int,
    data: XmasGiftCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    participant = _get_participant(event_id, user.id, db)
    if not participant and not user.is_admin:
        raise HTTPException(status_code=403, detail="Join the event before adding gifts")

    gift = XmasGift(
        event_id=event_id,
        from_participant_id=participant.id if participant else None,
        to_display_name=data.to_display_name,
        from_display_name=data.from_display_name,
        description=data.description,
        image_url=data.image_url,
        is_secret_santa=data.is_secret_santa,
    )
    db.add(gift)
    db.commit()
    db.refresh(gift)
    return gift


@router.patch("/events/{event_id}/gifts/{gift_id}", response_model=XmasGiftOut)
def update_gift(
    event_id: int,
    gift_id: int,
    data: XmasGiftUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    gift = (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event_id, XmasGift.id == gift_id)
        .first()
    )
    if not gift:
        raise HTTPException(status_code=404, detail="Gift not found")

    _require_gift_owner_or_admin(gift, event_id, user, db)
    if gift.is_opened:
        raise HTTPException(status_code=409, detail="Cannot edit an opened gift")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(gift, field, value)
    db.commit()
    db.refresh(gift)
    return gift


@router.delete("/events/{event_id}/gifts/{gift_id}")
def delete_gift(
    event_id: int,
    gift_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    gift = (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event_id, XmasGift.id == gift_id)
        .first()
    )
    if not gift:
        raise HTTPException(status_code=404, detail="Gift not found")

    _require_gift_owner_or_admin(gift, event_id, user, db)
    if gift.is_opened:
        raise HTTPException(status_code=409, detail="Cannot delete an opened gift")

    db.delete(gift)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Host draw / smart random
# ---------------------------------------------------------------------------

@router.post("/events/{event_id}/draw", response_model=XmasGiftOut)
def draw_gift(
    event_id: int,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    gift = pick_next_gift(db, event)
    if not gift:
        raise HTTPException(status_code=409, detail="No unopened gifts remain")

    record_draw(db, event, gift)
    db.refresh(gift)
    return gift


@router.get("/events/{event_id}/draws", response_model=List[XmasDrawOut])
def list_draws(
    event_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, db)
    return (
        db.query(XmasDraw)
        .filter(XmasDraw.event_id == event_id)
        .order_by(XmasDraw.round_number.asc())
        .all()
    )


@router.get("/events/by-room/{room_code}")
def get_event_by_room_code(room_code: str, db: Session = Depends(get_db)):
    event = db.query(XmasEvent).filter(XmasEvent.room_code == room_code.upper()).first()
    if not event:
        raise HTTPException(status_code=404, detail="Room not found")
    return XmasEventOut.model_validate(event)


@router.get("/events/{event_id}/host")
def host_state(event_id: int, db: Session = Depends(get_db)):
    """Public read-only host display state for the TV / party display."""
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    gifts = (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event_id)
        .order_by(XmasGift.created_at.asc())
        .all()
    )
    draws = (
        db.query(XmasDraw)
        .filter(XmasDraw.event_id == event_id)
        .order_by(XmasDraw.round_number.asc())
        .all()
    )
    participants = (
        db.query(XmasParticipant)
        .filter(XmasParticipant.event_id == event_id)
        .all()
    )

    total_tickets = event.lottery_total or 0
    awarded_tickets = (
        db.query(XmasLotteryTicket)
        .filter(XmasLotteryTicket.event_id == event.id, XmasLotteryTicket.is_awarded == True)
        .count()
    )
    last_ticket = (
        db.query(XmasLotteryTicket)
        .filter(XmasLotteryTicket.event_id == event.id, XmasLotteryTicket.is_awarded == True)
        .order_by(XmasLotteryTicket.awarded_at.desc())
        .first()
    )
    last_winner_name = None
    if last_ticket and last_ticket.draw:
        gift = last_ticket.draw.gift
        last_winner_name = gift.to_display_name if gift else None

    return {
        "event": XmasEventOut.model_validate(event),
        "gifts": [XmasGiftOut.model_validate(g) for g in gifts],
        "draws": [XmasDrawOut.model_validate(d) for d in draws],
        "participants": [XmasParticipantOut.model_validate(p) for p in participants],
        "lottery": {
            "total": total_tickets,
            "awarded": awarded_tickets,
            "remaining": total_tickets - awarded_tickets,
            "last_winner_name": last_winner_name,
        },
    }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _get_participant(event_id: int, user_id: int, db: Session) -> Optional[XmasParticipant]:
    return (
        db.query(XmasParticipant)
        .filter(XmasParticipant.event_id == event_id, XmasParticipant.user_id == user_id)
        .first()
    )


def _require_participant_or_admin(event: XmasEvent, user: User, db: Session):
    if user.is_admin:
        return
    participant = _get_participant(event.id, user.id, db)
    if not participant:
        raise HTTPException(status_code=403, detail="Join this event to view details")


def _require_gift_owner_or_admin(gift: XmasGift, event_id: int, user: User, db: Session):
    if user.is_admin:
        return
    participant = _get_participant(event_id, user.id, db)
    if not participant:
        raise HTTPException(status_code=403, detail="Not a participant in this event")
    if gift.from_participant_id and gift.from_participant_id != participant.id:
        raise HTTPException(status_code=403, detail="Can only edit your own gifts")
