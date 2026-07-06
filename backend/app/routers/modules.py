from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user, require_admin, user_module_slugs
from ..models import Module, User
from ..schemas import ModuleOut, ModuleUpdate

router = APIRouter(prefix="/modules", tags=["modules"])


@router.get("", response_model=list[ModuleOut])
def list_modules(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    """Modules the current user may open (admins get all)."""
    allowed = user_module_slugs(db, user)
    return db.scalars(
        select(Module).where(Module.slug.in_(allowed)).order_by(Module.order)
    ).all()


@router.patch("/{module_id}", response_model=ModuleOut, dependencies=[Depends(require_admin)])
def update_module(module_id: int, payload: ModuleUpdate, db: Session = Depends(get_db)):
    module = db.get(Module, module_id)
    if not module:
        raise HTTPException(status_code=404, detail="Module not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(module, k, v)
    db.commit()
    db.refresh(module)
    return module
