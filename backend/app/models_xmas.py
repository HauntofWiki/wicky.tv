from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, Boolean,
    DateTime, ForeignKey, UniqueConstraint
)
from sqlalchemy.orm import relationship
from app.database import Base


class XmasEvent(Base):
    __tablename__ = "xmas_events"

    id = Column(Integer, primary_key=True)
    holiday = Column(String(50), nullable=False)
    year = Column(Integer, nullable=False)
    status = Column(String(20), default="draft", nullable=False)
    # draft -> open -> running -> closed
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    room_code = Column(String(16), unique=True, index=True, nullable=True)
    sound_url = Column(String(512), nullable=True)
    lottery_total = Column(Integer, default=0, nullable=False)
    is_hidden = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    created_by = relationship("User", foreign_keys=[created_by_user_id])
    gifts = relationship("XmasGift", back_populates="event", cascade="all, delete-orphan")
    participants = relationship("XmasParticipant", back_populates="event", cascade="all, delete-orphan")
    draws = relationship("XmasDraw", back_populates="event", cascade="all, delete-orphan")
    lottery_tickets = relationship("XmasLotteryTicket", back_populates="event", cascade="all, delete-orphan")
    reactions = relationship("XmasReaction", back_populates="event", cascade="all, delete-orphan")

    __table_args__ = (UniqueConstraint("holiday", "year", name="uq_xmas_event_holiday_year"),)


class XmasParticipant(Base):
    __tablename__ = "xmas_participants"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("xmas_events.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    nickname = Column(String(100), nullable=True)
    is_admin = Column(Boolean, default=False, nullable=False)
    is_guest = Column(Boolean, default=False, nullable=False)
    guest_session = Column(String(64), nullable=True, index=True)
    status_message = Column(String(60), nullable=True)
    joined_at = Column(DateTime, default=datetime.utcnow)

    event = relationship("XmasEvent", back_populates="participants")
    user = relationship("User", foreign_keys=[user_id])

    __table_args__ = (
        UniqueConstraint(
            "event_id", "user_id",
            name="uq_xmas_participant_event_user",
            postgresql_nulls_not_distinct=False,
        ),
        UniqueConstraint(
            "event_id", "guest_session",
            name="uq_xmas_participant_event_guest",
            postgresql_nulls_not_distinct=False,
        ),
    )


class XmasGift(Base):
    __tablename__ = "xmas_gifts"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("xmas_events.id"), nullable=False)
    to_participant_id = Column(Integer, ForeignKey("xmas_participants.id", ondelete="SET NULL"), nullable=True)
    from_participant_id = Column(Integer, ForeignKey("xmas_participants.id", ondelete="SET NULL"), nullable=True)
    recipient_name = Column(String(100), nullable=False)
    to_display_name = Column(String(100), nullable=False)
    from_display_name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    sound_url = Column(String(500), nullable=True)
    is_secret_santa = Column(Boolean, default=False, nullable=False)
    is_opened = Column(Boolean, default=False, nullable=False)
    opened_at = Column(DateTime, nullable=True)
    opened_order = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    event = relationship("XmasEvent", back_populates="gifts")
    to_participant = relationship("XmasParticipant", foreign_keys=[to_participant_id])
    from_participant = relationship("XmasParticipant", foreign_keys=[from_participant_id])


class XmasDraw(Base):
    __tablename__ = "xmas_draws"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("xmas_events.id"), nullable=False)
    round_number = Column(Integer, nullable=False)
    gift_id = Column(Integer, ForeignKey("xmas_gifts.id"), nullable=False)
    lottery_ticket_id = Column(Integer, ForeignKey("xmas_lottery_tickets.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    event = relationship("XmasEvent", back_populates="draws")
    gift = relationship("XmasGift")
    lottery_ticket = relationship("XmasLotteryTicket", back_populates="draw")


class XmasLotteryTicket(Base):
    __tablename__ = "xmas_lottery_tickets"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("xmas_events.id"), nullable=False)
    ticket_number = Column(Integer, nullable=False)
    round_number = Column(Integer, nullable=True)
    is_awarded = Column(Boolean, default=False, nullable=False)
    awarded_to_participant_id = Column(Integer, ForeignKey("xmas_participants.id", ondelete="SET NULL"), nullable=True)
    awarded_at = Column(DateTime, nullable=True)

    event = relationship("XmasEvent", back_populates="lottery_tickets")
    awarded_to = relationship("XmasParticipant")
    draw = relationship("XmasDraw", back_populates="lottery_ticket", uselist=False)


class XmasReaction(Base):
    __tablename__ = "xmas_reactions"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("xmas_events.id"), nullable=False)
    participant_id = Column(Integer, ForeignKey("xmas_participants.id", ondelete="SET NULL"), nullable=True)
    emoji = Column(String(16), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    event = relationship("XmasEvent", back_populates="reactions")
    participant = relationship("XmasParticipant")
