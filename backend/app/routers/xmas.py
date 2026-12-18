from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_admin
from app.database import get_db
from app.models import User

router = APIRouter(prefix="/xmas", tags=["xmas"])


@router.get("/health")
def xmas_health(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {"status": "ok", "user": user.username}


@router.get("/admin/health")
def xmas_admin_health(
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return {"status": "ok", "admin": user.username}
