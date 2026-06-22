from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import get_current_user, require_admin
from ..models import Lead, Role, Stage, User
from ..schemas import LeadCreate, LeadOut, LeadUpdate

router = APIRouter(prefix="/leads", tags=["leads"])


def _default_stage_id(db: Session) -> int:
    stage = db.scalar(select(Stage).order_by(Stage.order))
    if not stage:
        raise HTTPException(status_code=500, detail="No pipeline stages configured")
    return stage.id


def _visible_lead_or_404(db: Session, lead_id: int, user: User) -> Lead:
    lead = db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    if user.role != Role.admin and lead.assigned_to != user.id:
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead


@router.get("", response_model=list[LeadOut])
def list_leads(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    stage_id: int | None = None,
    assigned_to: int | None = None,
    source: str | None = None,
    q: str | None = Query(None, description="search name/email/phone/company"),
    limit: int = Query(200, le=1000),
    offset: int = 0,
):
    stmt = select(Lead).options(joinedload(Lead.assignee))

    # Members only ever see their own leads
    if user.role != Role.admin:
        stmt = stmt.where(Lead.assigned_to == user.id)
    elif assigned_to is not None:
        stmt = stmt.where(Lead.assigned_to == assigned_to)

    if stage_id is not None:
        stmt = stmt.where(Lead.stage_id == stage_id)
    if source:
        stmt = stmt.where(Lead.source == source)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(
                Lead.name.ilike(like),
                Lead.email.ilike(like),
                Lead.phone.ilike(like),
                Lead.company.ilike(like),
            )
        )

    stmt = stmt.order_by(Lead.created_at.desc()).limit(limit).offset(offset)
    return db.scalars(stmt).all()


@router.get("/{lead_id}", response_model=LeadOut)
def get_lead(
    lead_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return _visible_lead_or_404(db, lead_id, user)


@router.post("", response_model=LeadOut, status_code=201)
def create_lead(
    payload: LeadCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    data = payload.model_dump()
    if not data.get("stage_id"):
        data["stage_id"] = _default_stage_id(db)
    lead = Lead(**data)
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return lead


@router.patch("/{lead_id}", response_model=LeadOut)
def update_lead(
    lead_id: int,
    payload: LeadUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    lead = _visible_lead_or_404(db, lead_id, user)
    data = payload.model_dump(exclude_unset=True)
    # Only admins may reassign leads
    if "assigned_to" in data and user.role != Role.admin:
        data.pop("assigned_to")
    for k, v in data.items():
        setattr(lead, k, v)
    db.commit()
    db.refresh(lead)
    return lead


@router.delete("/{lead_id}", status_code=204)
def delete_lead(
    lead_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    lead = db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    db.delete(lead)
    db.commit()
