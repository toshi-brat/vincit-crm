from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import require_admin
from ..models import Module, User, Vertical
from ..schemas import UserCreate, UserOut, UserUpdate
from ..security import hash_password

router = APIRouter(prefix="/users", tags=["users"], dependencies=[Depends(require_admin)])


def _load_verticals(db: Session, ids: list[int]) -> list[Vertical]:
    if not ids:
        return []
    return list(db.scalars(select(Vertical).where(Vertical.id.in_(ids))).all())


def _load_modules(db: Session, ids: list[int]) -> list[Module]:
    if not ids:
        return []
    return list(db.scalars(select(Module).where(Module.id.in_(ids))).all())


@router.get("", response_model=list[UserOut])
def list_users(vertical_id: int | None = None, db: Session = Depends(get_db)):
    stmt = select(User).order_by(User.created_at.desc())
    if vertical_id is not None:
        stmt = stmt.where(User.verticals.any(Vertical.id == vertical_id))
    return db.scalars(stmt).all()


@router.post("", response_model=UserOut, status_code=201)
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.email == payload.email)):
        raise HTTPException(status_code=409, detail="Email already exists")
    user = User(
        name=payload.name,
        email=payload.email,
        role=payload.role,
        password_hash=hash_password(payload.password),
        verticals=_load_verticals(db, payload.vertical_ids),
        modules=_load_modules(db, payload.module_ids),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.patch("/{user_id}", response_model=UserOut)
def update_user(user_id: int, payload: UserUpdate, db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    data = payload.model_dump(exclude_unset=True)
    if "password" in data:
        user.password_hash = hash_password(data.pop("password"))
    if "email" in data and data["email"] != user.email:
        if db.scalar(select(User).where(User.email == data["email"])):
            raise HTTPException(status_code=409, detail="Email already exists")
    if "vertical_ids" in data:
        user.verticals = _load_verticals(db, data.pop("vertical_ids") or [])
    if "module_ids" in data:
        user.modules = _load_modules(db, data.pop("module_ids") or [])
    for k, v in data.items():
        setattr(user, k, v)
    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=204)
def deactivate_user(user_id: int, db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    # Soft-delete: keep lead-assignment history intact
    user.active = False
    db.commit()
