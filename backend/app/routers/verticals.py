from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user, require_admin, user_vertical_ids
from ..models import User, Vertical
from ..schemas import VerticalCreate, VerticalOut, VerticalUpdate

router = APIRouter(prefix="/verticals", tags=["verticals"])


@router.get("", response_model=list[VerticalOut])
def list_verticals(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    """Verticals the current user may access (admins get all)."""
    allowed = user_vertical_ids(db, user)
    return db.scalars(
        select(Vertical).where(Vertical.id.in_(allowed)).order_by(Vertical.order)
    ).all()


@router.post("", response_model=VerticalOut, status_code=201, dependencies=[Depends(require_admin)])
def create_vertical(payload: VerticalCreate, db: Session = Depends(get_db)):
    if db.scalar(select(Vertical).where(Vertical.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Slug already exists")
    max_order = db.scalar(select(func.max(Vertical.order))) or 0
    vertical = Vertical(order=max_order + 1, **payload.model_dump())
    db.add(vertical)
    db.commit()
    db.refresh(vertical)
    return vertical


@router.patch("/{vertical_id}", response_model=VerticalOut, dependencies=[Depends(require_admin)])
def update_vertical(
    vertical_id: int, payload: VerticalUpdate, db: Session = Depends(get_db)
):
    vertical = db.get(Vertical, vertical_id)
    if not vertical:
        raise HTTPException(status_code=404, detail="Vertical not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(vertical, k, v)
    db.commit()
    db.refresh(vertical)
    return vertical
