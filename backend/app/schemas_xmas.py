from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class XmasEventCreate(BaseModel):
    holiday: str
    year: int


class XmasEventUpdate(BaseModel):
    holiday: Optional[str] = None
    year: Optional[int] = None
    status: Optional[str] = None
    room_code: Optional[str] = None
    sound_url: Optional[str] = None
    lottery_total: Optional[int] = None
    is_hidden: Optional[bool] = None


class XmasEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    holiday: str
    year: int
    status: str
    room_code: Optional[str]
    sound_url: Optional[str]
    lottery_total: int
    is_hidden: bool
    created_by_user_id: int
    created_at: datetime
    updated_at: datetime


class XmasParticipantCreate(BaseModel):
    nickname: Optional[str] = None


class XmasParticipantStatusUpdate(BaseModel):
    status_message: Optional[str] = Field(None, max_length=60)


class XmasParticipantProfile(BaseModel):
    username: Optional[str] = None
    display_name: Optional[str] = None
    title: Optional[str] = None


class XmasParticipantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    user_id: Optional[int] = None
    nickname: Optional[str]
    is_admin: bool
    is_guest: bool = False
    guest_session: Optional[str] = None
    status_message: Optional[str] = None
    joined_at: datetime
    profile: Optional[XmasParticipantProfile] = None


class XmasGiftCreate(BaseModel):
    recipient_name: str
    to_display_name: str
    from_display_name: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_secret_santa: bool = False


class XmasGiftUpdate(BaseModel):
    recipient_name: Optional[str] = None
    to_display_name: Optional[str] = None
    from_display_name: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_secret_santa: Optional[bool] = None


class XmasGiftOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    recipient_name: str
    to_display_name: str
    from_display_name: str
    description: Optional[str]
    image_url: Optional[str]
    is_secret_santa: bool
    is_opened: bool
    opened_at: Optional[datetime]
    opened_order: Optional[int]
    created_at: datetime
    from_participant: Optional[XmasParticipantOut] = None
    lottery_ticket_id: Optional[int] = None


class XmasDrawOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    round_number: int
    gift_id: int
    lottery_ticket_id: Optional[int]
    created_at: datetime


class XmasReactionCreate(BaseModel):
    emoji: str


class XmasReactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    participant_id: Optional[int] = None
    emoji: str
    created_at: datetime
    participant: Optional[XmasParticipantOut] = None
