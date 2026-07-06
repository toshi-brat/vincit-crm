from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import get_current_user, require_admin, require_vertical, user_vertical_ids
from ..models import (
    ActivityLog,
    Comment,
    GeneratedReport,
    Lead,
    Notification,
    Product,
    Role,
    Stage,
    User,
)
from ..schemas import ActivityOut, LeadCreate, LeadOut, LeadUpdate
from ..services import activity
from ..services.notifications import notify

router = APIRouter(prefix="/leads", tags=["leads"])


def _default_stage_id(db: Session, vertical_id: int) -> int:
    stage = db.scalar(
        select(Stage).where(Stage.vertical_id == vertical_id).order_by(Stage.order)
    )
    if not stage:
        raise HTTPException(
            status_code=400, detail="No pipeline stages configured for this vertical"
        )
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
    vertical_id: int = Depends(require_vertical),
    stage_id: int | None = None,
    assigned_to: int | None = None,
    product_id: int | None = None,
    source: str | None = None,
    q: str | None = Query(None, description="search name/email/phone/company"),
    limit: int = Query(5000, le=10000),
    offset: int = 0,
):
    stmt = (
        select(Lead)
        .options(joinedload(Lead.assignee), joinedload(Lead.product))
        .where(Lead.vertical_id == vertical_id)
    )

    # Members only ever see their own leads
    if user.role != Role.admin:
        stmt = stmt.where(Lead.assigned_to == user.id)
    elif assigned_to is not None:
        stmt = stmt.where(Lead.assigned_to == assigned_to)

    if stage_id is not None:
        stmt = stmt.where(Lead.stage_id == stage_id)
    if product_id is not None:
        stmt = stmt.where(Lead.product_id == product_id)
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


@router.get("/{lead_id}/activity", response_model=list[ActivityOut])
def lead_activity(
    lead_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _visible_lead_or_404(db, lead_id, user)
    stmt = (
        select(ActivityLog)
        .options(joinedload(ActivityLog.user))
        .where(ActivityLog.lead_id == lead_id)
        .order_by(ActivityLog.created_at.desc())
    )
    return db.scalars(stmt).all()


@router.post("", response_model=LeadOut, status_code=201)
def create_lead(
    payload: LeadCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    data = payload.model_dump()
    if data["vertical_id"] not in user_vertical_ids(db, user):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    if not data.get("stage_id"):
        data["stage_id"] = _default_stage_id(db, data["vertical_id"])
    if data.get("product_id"):
        product = db.get(Product, data["product_id"])
        if not product or product.vertical_id != data["vertical_id"]:
            raise HTTPException(
                status_code=400, detail="Product belongs to a different vertical"
            )
    # Members always own the leads they create; only admins may pick an assignee
    if user.role != Role.admin:
        data["assigned_to"] = user.id
    lead = Lead(**data)
    db.add(lead)
    db.flush()
    activity.log(db, lead.id, user.id, "created", "Lead created")
    if data.get("assigned_to") and data["assigned_to"] != user.id:
        notify(
            db, data["assigned_to"], "lead_assigned",
            f"New lead assigned: {lead.name}",
            lead_id=lead.id,
        )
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

    # Capture changes worth logging before applying
    if "stage_id" in data and data["stage_id"] != lead.stage_id:
        old = db.get(Stage, lead.stage_id)
        new = db.get(Stage, data["stage_id"])
        activity.log(
            db, lead.id, user.id, "stage_changed",
            f"{old.name if old else '?'} → {new.name if new else '?'}",
        )
        # Someone else moved a lead you own — worth knowing
        if lead.assigned_to and lead.assigned_to != user.id:
            notify(
                db, lead.assigned_to, "stage_changed",
                f"{lead.name} moved to {new.name if new else '?'}",
                lead_id=lead.id,
            )
    if "assigned_to" in data and data["assigned_to"] != lead.assigned_to:
        new_user = db.get(User, data["assigned_to"]) if data["assigned_to"] else None
        activity.log(
            db, lead.id, user.id, "assigned",
            f"Assigned to {new_user.name}" if new_user else "Unassigned",
        )
        if new_user and new_user.id != user.id:
            notify(
                db, new_user.id, "lead_assigned",
                f"Lead assigned to you: {lead.name}",
                lead_id=lead.id,
            )
    if "product_id" in data and data["product_id"] != lead.product_id:
        new_product = db.get(Product, data["product_id"]) if data["product_id"] else None
        if new_product and new_product.vertical_id != lead.vertical_id:
            raise HTTPException(
                status_code=400, detail="Product belongs to a different vertical"
            )
        activity.log(
            db, lead.id, user.id, "product_set",
            f"Interested in {new_product.name}" if new_product else "Product cleared",
        )
    if "follow_up_at" in data and data["follow_up_at"] != lead.follow_up_at:
        when = data["follow_up_at"]
        activity.log(
            db, lead.id, user.id, "follow_up",
            f"Follow-up set for {when.isoformat()}" if when else "Follow-up cleared",
        )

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
    # Postgres enforces FKs (SQLite didn't): remove children before the lead
    db.query(Comment).filter(Comment.lead_id == lead_id).delete()
    db.query(ActivityLog).filter(ActivityLog.lead_id == lead_id).delete()
    db.query(Notification).filter(Notification.lead_id == lead_id).delete()
    db.query(GeneratedReport).filter(GeneratedReport.lead_id == lead_id).delete()
    db.delete(lead)
    db.commit()
