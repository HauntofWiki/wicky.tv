import uuid
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Cookie, Depends, File, HTTPException, Request, Response, UploadFile
from sqlalchemy.orm import Session

from app.auth import get_current_user, get_optional_current_user, require_admin
from app.database import get_db
from app.models import User
from app.models_xmas import (
    XmasDraw,
    XmasEvent,
    XmasGift,
    XmasLotteryTicket,
    XmasParticipant,
    XmasReaction,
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
    XmasParticipantProfile,
    XmasParticipantStatusUpdate,
    XmasDrawOut,
    XmasReactionCreate,
    XmasReactionOut,
)
from app.services.xmas import pick_next_gift, record_draw, seed_lottery_tickets
from app.storage import media_url, upload_file

router = APIRouter(prefix="/xmas", tags=["xmas"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
GUEST_COOKIE = "xmas_guest_id"


def _guest_id(request: Request) -> Optional[str]:
    return request.cookies.get(GUEST_COOKIE)


def _set_guest_cookie(response: Response, guest_id: str):
    response.set_cookie(
        key=GUEST_COOKIE,
        value=guest_id,
        httponly=True,
        samesite="lax",
        secure=True,
        max_age=30 * 24 * 3600,
        domain=".wicky.tv",
    )


def _participant_out(participant: XmasParticipant) -> XmasParticipantOut:
    profile = None
    if participant.user:
        profile = XmasParticipantProfile(
            username=participant.user.username,
            display_name=participant.user.display_name,
            title=participant.user.title,
        )
    return XmasParticipantOut.model_validate(
        participant, from_attributes=True
    ).model_copy(update={"profile": profile})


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
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    # Any signed-in user can see non-hidden events; admins see all.
    if user:
        q = db.query(XmasEvent)
        if not user.is_admin:
            q = q.filter(XmasEvent.is_hidden == False)
        return q.order_by(XmasEvent.created_at.desc()).all()
    return []


@router.get("/events/current", response_model=XmasEventOut)
def get_current_event(
    user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Return the current event: running, then ready, then open, then the latest closed."""
    event = (
        db.query(XmasEvent)
        .filter(XmasEvent.status == "running", XmasEvent.is_hidden == False)
        .order_by(XmasEvent.created_at.desc())
        .first()
    )
    if not event:
        event = (
            db.query(XmasEvent)
            .filter(XmasEvent.status == "ready", XmasEvent.is_hidden == False)
            .order_by(XmasEvent.created_at.desc())
            .first()
        )
    if not event:
        event = (
            db.query(XmasEvent)
            .filter(XmasEvent.status == "open", XmasEvent.is_hidden == False)
            .order_by(XmasEvent.created_at.desc())
            .first()
        )
    if not event:
        event = (
            db.query(XmasEvent)
            .filter(XmasEvent.status == "closed", XmasEvent.is_hidden == False)
            .order_by(XmasEvent.created_at.desc())
            .first()
        )
    if not event:
        raise HTTPException(status_code=404, detail="No events found")
    return event


@router.get("/events/{event_id}", response_model=XmasEventOut)
def get_event(
    event_id: int,
    request: Request,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, _guest_id(request), db)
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
        allowed = {'draft', 'open', 'ready', 'running', 'closed'}
        if data.status not in allowed:
            raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {allowed}")
        event.status = data.status
        if data.status == 'running':
            # Re-seed lottery tickets when the party starts so the pool matches
            # the current list of unopened gifts.
            seed_lottery_tickets(db, event)
    if data.room_code is not None:
        event.room_code = data.room_code.strip().upper()
    if data.sound_url is not None:
        event.sound_url = data.sound_url
    if data.lottery_total is not None:
        event.lottery_total = max(0, data.lottery_total)
        seed_lottery_tickets(db, event)
    if data.holiday is not None:
        holiday = data.holiday.strip() or event.holiday
    else:
        holiday = event.holiday
    if data.year is not None:
        year = data.year
    else:
        year = event.year
    if data.is_hidden is not None:
        event.is_hidden = data.is_hidden
    if (holiday, year) != (event.holiday, event.year):
        existing = db.query(XmasEvent).filter(
            XmasEvent.id != event_id,
            XmasEvent.holiday == holiday,
            XmasEvent.year == year,
        ).first()
        if existing:
            raise HTTPException(
                status_code=409,
                detail=f"An event already exists for {holiday} {year}",
            )
        event.holiday = holiday
        event.year = year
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
    db.query(XmasReaction).filter(XmasReaction.event_id == event_id).delete()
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
    request: Request,
    response: Response,
    user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    guest_session = _guest_id(request)

    if user:
        existing = (
            db.query(XmasParticipant)
            .filter(XmasParticipant.event_id == event_id, XmasParticipant.user_id == user.id)
            .first()
        )
        # If the same browser previously joined as a guest, remove that guest record
        # now that a real user is joining.
        if guest_session:
            db.query(XmasParticipant).filter(
                XmasParticipant.event_id == event_id,
                XmasParticipant.is_guest == True,
                XmasParticipant.guest_session == guest_session,
            ).delete(synchronize_session=False)
        if existing:
            db.commit()
            return _participant_out(existing)
        nickname = data.nickname or user.display_name or user.username
        participant = XmasParticipant(
            event_id=event_id,
            user_id=user.id,
            nickname=nickname,
            is_admin=user.is_admin,
        )
    else:
        if not guest_session:
            guest_session = uuid.uuid4().hex
            _set_guest_cookie(response, guest_session)
        existing = (
            db.query(XmasParticipant)
            .filter(
                XmasParticipant.event_id == event_id,
                XmasParticipant.is_guest == True,
                XmasParticipant.guest_session == guest_session,
            )
            .first()
        )
        if existing:
            raise HTTPException(status_code=409, detail="Already joined this event as a guest")
        nickname = data.nickname or "guest"
        participant = XmasParticipant(
            event_id=event_id,
            user_id=None,
            nickname=nickname,
            is_guest=True,
            guest_session=guest_session,
        )

    db.add(participant)
    db.commit()
    db.refresh(participant)
    return _participant_out(participant)


@router.get("/events/{event_id}/participants", response_model=List[XmasParticipantOut])
def list_participants(
    event_id: int,
    request: Request,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, _guest_id(request), db)

    participants = (
        db.query(XmasParticipant)
        .filter(XmasParticipant.event_id == event_id)
        .all()
    )
    return [_participant_out(p) for p in participants]


@router.get("/events/{event_id}/participants/me", response_model=XmasParticipantOut)
def get_current_participant(
    event_id: int,
    request: Request,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    participant = _current_participant(event_id, user, _guest_id(request), db)
    if not participant:
        raise HTTPException(status_code=404, detail="Not a participant in this event")
    return _participant_out(participant)


@router.get("/participants/me", response_model=XmasParticipantOut)
def get_any_current_participant(
    request: Request,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Return the most recent participant for this session/user across any event."""
    participant = None
    if user:
        participant = (
            db.query(XmasParticipant)
            .filter(XmasParticipant.user_id == user.id)
            .order_by(XmasParticipant.joined_at.desc())
            .first()
        )
    if not participant:
        guest_session = _guest_id(request)
        if guest_session:
            participant = (
                db.query(XmasParticipant)
                .filter(XmasParticipant.is_guest == True, XmasParticipant.guest_session == guest_session)
                .order_by(XmasParticipant.joined_at.desc())
                .first()
            )
    if not participant:
        raise HTTPException(status_code=404, detail="No event joined yet")
    return _participant_out(participant)


@router.delete("/events/{event_id}/participants/me")
def leave_event(
    event_id: int,
    request: Request,
    response: Response,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    participant = _current_participant(event_id, user, _guest_id(request), db)
    if not participant:
        raise HTTPException(status_code=404, detail="Not a participant in this event")

    db.delete(participant)
    db.commit()

    if participant.is_guest:
        response.delete_cookie(key=GUEST_COOKIE, domain=".wicky.tv")

    return {"ok": True}


@router.patch("/events/{event_id}/participants/me/status", response_model=XmasParticipantOut)
def update_participant_status(
    event_id: int,
    payload: XmasParticipantStatusUpdate,
    request: Request,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    participant = _current_participant(event_id, user, _guest_id(request), db)
    if not participant:
        raise HTTPException(status_code=404, detail="Not a participant in this event")

    participant.status_message = (payload.status_message or "").strip() or None
    db.commit()
    db.refresh(participant)
    return _participant_out(participant)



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
    request: Request,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, _guest_id(request), db)
    gifts = (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event_id)
        .order_by(XmasGift.created_at.asc())
        .all()
    )
    return [
        XmasGiftOut.model_validate(g, from_attributes=True).model_copy(
            update={"from_participant": _participant_out(g.from_participant) if g.from_participant else None}
        )
        for g in gifts
    ]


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

    if not user.is_admin and event.status != 'open':
        raise HTTPException(status_code=403, detail="Gifts can only be added while the event is open")

    participant = _ensure_participant(event_id, user, db)

    gift = XmasGift(
        event_id=event_id,
        from_participant_id=participant.id,
        recipient_name=data.recipient_name,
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

    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not user.is_admin and event and event.status not in ('open', 'ready', 'running'):
        raise HTTPException(status_code=403, detail="Cannot edit gifts once the event is closed")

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

    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not user.is_admin and event and event.status != 'open':
        raise HTTPException(status_code=403, detail="Gifts can only be deleted while the event is open")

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
        # If there are no unopened gifts, close the event automatically.
        if event.status != 'closed':
            event.status = 'closed'
            db.commit()
        raise HTTPException(status_code=409, detail="No unopened gifts remain")

    draw = record_draw(db, event, gift)
    remaining = (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event_id, XmasGift.is_opened == False)
        .count()
    )
    if remaining == 0:
        event.status = 'closed'
    db.commit()
    db.refresh(gift)
    if draw:
        gift.lottery_ticket_id = draw.lottery_ticket_id
    return gift


@router.get("/events/{event_id}/draws", response_model=List[XmasDrawOut])
def list_draws(
    event_id: int,
    request: Request,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, _guest_id(request), db)
    return (
        db.query(XmasDraw)
        .filter(XmasDraw.event_id == event_id)
        .order_by(XmasDraw.round_number.asc())
        .all()
    )


# ---------------------------------------------------------------------------
# Lobby reactions / emoji spam
# ---------------------------------------------------------------------------


def _current_participant(
    event_id: int,
    user: Optional[User],
    guest_session: Optional[str],
    db: Session,
) -> Optional[XmasParticipant]:
    if user:
        return _get_participant(event_id, user.id, db)
    return _get_guest_participant(event_id, guest_session, db)


@router.post("/events/{event_id}/reactions", response_model=XmasReactionOut)
def create_reaction(
    event_id: int,
    data: XmasReactionCreate,
    request: Request,
    user: User = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    participant = _current_participant(event_id, user, _guest_id(request), db)
    if not participant:
        raise HTTPException(status_code=403, detail="Join this event to react")

    reaction = XmasReaction(
        event_id=event_id,
        participant_id=participant.id,
        emoji=data.emoji[:16],
    )
    db.add(reaction)
    db.commit()
    db.refresh(reaction)
    return XmasReactionOut.model_validate(reaction, from_attributes=True).model_copy(
        update={"participant": _participant_out(reaction.participant)}
    )


@router.get("/events/{event_id}/reactions", response_model=List[XmasReactionOut])
def list_reactions(
    event_id: int,
    request: Request,
    user: User = Depends(get_optional_current_user),
    limit: int = 50,
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    _require_participant_or_admin(event, user, _guest_id(request), db)

    reactions = (
        db.query(XmasReaction)
        .filter(XmasReaction.event_id == event_id)
        .order_by(XmasReaction.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        XmasReactionOut.model_validate(r, from_attributes=True).model_copy(
            update={"participant": _participant_out(r.participant)}
        )
        for r in reversed(reactions)
    ]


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
    reactions = (
        db.query(XmasReaction)
        .filter(XmasReaction.event_id == event_id)
        .order_by(XmasReaction.created_at.desc())
        .limit(30)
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
        "gifts": [
            XmasGiftOut.model_validate(g, from_attributes=True).model_copy(
                update={"from_participant": _participant_out(g.from_participant) if g.from_participant else None}
            )
            for g in gifts
        ],
        "draws": [XmasDrawOut.model_validate(d) for d in draws],
        "participants": [_participant_out(p) for p in participants],
        "reactions": [
            XmasReactionOut.model_validate(r, from_attributes=True).model_copy(
                update={"participant": _participant_out(r.participant)}
            )
            for r in reversed(reactions)
        ],
        "lottery": {
            "total": total_tickets,
            "awarded": awarded_tickets,
            "remaining": total_tickets - awarded_tickets,
            "last_winner_name": last_winner_name,
        },
    }


@router.get("/events/{event_id}/unwrapped")
def unwrapped_event(
    event_id: int,
    user: Optional[User] = Depends(get_optional_current_user),
    guest_session: Optional[str] = Cookie(None),
    db: Session = Depends(get_db),
):
    event = db.query(XmasEvent).filter(XmasEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.is_hidden:
        _require_participant_or_admin(event, user, guest_session, db)

    total_gifts = db.query(XmasGift).filter(XmasGift.event_id == event_id).count()
    opened_gifts = (
        db.query(XmasGift)
        .filter(XmasGift.event_id == event_id, XmasGift.is_opened == True)
        .count()
    )
    total_participants = (
        db.query(XmasParticipant).filter(XmasParticipant.event_id == event_id).count()
    )

    draws = (
        db.query(XmasDraw)
        .filter(XmasDraw.event_id == event_id)
        .order_by(XmasDraw.round_number.asc())
        .all()
    )
    gifts = db.query(XmasGift).filter(XmasGift.event_id == event_id).all()
    gifts_by_id = {g.id: g for g in gifts}

    awarded_tickets = (
        db.query(XmasLotteryTicket)
        .filter(
            XmasLotteryTicket.event_id == event_id,
            XmasLotteryTicket.is_awarded == True,
        )
        .order_by(XmasLotteryTicket.round_number.asc())
        .all()
    )

    rolls = []
    prev_time = None
    for d in draws:
        gift = gifts_by_id.get(d.gift_id)
        seconds_since = None
        if prev_time and d.created_at:
            seconds_since = max(0, int((d.created_at - prev_time).total_seconds()))
        if d.created_at:
            prev_time = d.created_at
        rolls.append(
            {
                "round": d.round_number,
                "gift_display": gift.to_display_name if gift else None,
                "recipient": gift.recipient_name if gift else None,
                "giver": "Secret Santa" if (gift and gift.is_secret_santa) else (gift.from_display_name if gift else None),
                "secret_santa": gift.is_secret_santa if gift else False,
                "drawn_at": d.created_at,
                "seconds_since_previous": seconds_since,
                "lottery_ticket_id": d.lottery_ticket_id,
            }
        )

    recipient_counts = {}
    giver_counts = {}
    for g in gifts:
        rkey = (g.recipient_name or "").strip()
        if rkey:
            recipient_counts.setdefault(rkey, {"display": g.to_display_name, "count": 0})
            recipient_counts[rkey]["count"] += 1
        if g.is_secret_santa:
            continue
        gkey = (g.from_display_name or "").strip()
        if gkey:
            giver_counts.setdefault(gkey, {"count": 0, "has_secret_santa": False})
            giver_counts[gkey]["count"] += 1
            if g.is_secret_santa:
                giver_counts[gkey]["has_secret_santa"] = True

    lottery_winners = {}
    for t in awarded_tickets:
        gift = gifts_by_id.get(t.draw.gift_id) if t.draw else None
        name = gift.to_display_name if gift else "unknown"
        lottery_winners.setdefault(
            name,
            {"display": name, "wins": 0, "rounds": []},
        )
        lottery_winners[name]["wins"] += 1
        lottery_winners[name]["rounds"].append(t.round_number)

    first_draw = draws[0].created_at if draws else None
    last_draw = draws[-1].created_at if draws else None
    duration = None
    if first_draw and last_draw:
        duration = max(0, int((last_draw - first_draw).total_seconds()))
    avg_seconds = None
    if len(draws) > 1 and duration is not None:
        avg_seconds = round(duration / (len(draws) - 1), 1)

    return {
        "event": {
            "id": event.id,
            "holiday": event.holiday,
            "year": event.year,
            "status": event.status,
            "total_gifts": total_gifts,
            "opened_gifts": opened_gifts,
            "total_participants": total_participants,
            "first_draw_at": first_draw,
            "last_draw_at": last_draw,
            "duration_seconds": duration,
            "avg_seconds_between_draws": avg_seconds,
        },
        "rolls": rolls,
        "recipients": sorted(
            [{"name": k, **v} for k, v in recipient_counts.items()],
            key=lambda x: -x["count"],
        ),
        "givers": sorted(
            [{"name": k, **v} for k, v in giver_counts.items()],
            key=lambda x: -x["count"],
        ),
        "lottery": {
            "total": event.lottery_total or 0,
            "awarded": len(awarded_tickets),
            "winners": sorted(
                list(lottery_winners.values()),
                key=lambda x: -x["wins"],
            ),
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


def _ensure_participant(event_id: int, user: User, db: Session) -> XmasParticipant:
    participant = _get_participant(event_id, user.id, db)
    if participant:
        return participant
    participant = XmasParticipant(
        event_id=event_id,
        user_id=user.id,
        nickname=user.display_name or user.username,
        is_admin=user.is_admin,
    )
    db.add(participant)
    db.commit()
    db.refresh(participant)
    return participant


def _get_guest_participant(event_id: int, guest_session: Optional[str], db: Session) -> Optional[XmasParticipant]:
    if not guest_session:
        return None
    return (
        db.query(XmasParticipant)
        .filter(
            XmasParticipant.event_id == event_id,
            XmasParticipant.is_guest == True,
            XmasParticipant.guest_session == guest_session,
        )
        .first()
    )


def _require_participant_or_admin(
    event: XmasEvent,
    user: Optional[User],
    guest_session: Optional[str],
    db: Session,
):
    # Signed-in users can view event details/gifts without joining.
    if user:
        return
    guest = _get_guest_participant(event.id, guest_session, db)
    if guest:
        return
    raise HTTPException(status_code=403, detail="Join this event to view details")


def _require_gift_owner_or_admin(gift: XmasGift, event_id: int, user: User, db: Session):
    if user.is_admin:
        return
    participant = _ensure_participant(event_id, user, db)
    if gift.from_participant_id and gift.from_participant_id != participant.id:
        raise HTTPException(status_code=403, detail="Can only edit your own gifts")
