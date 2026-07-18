from datetime import date as date_cls, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, or_, select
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
from ..schemas import (
    ActivityOut,
    AssigneeOut,
    EscalateRequest,
    LeadCreate,
    LeadOut,
    LeadUpdate,
    ResolveEscalationRequest,
)
from ..services import activity
from ..services.notifications import notify

router = APIRouter(prefix="/leads", tags=["leads"])

# Business runs in India — anchor "worked on X date" to IST day boundaries.
IST = timezone(timedelta(hours=5, minutes=30))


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
    # Owner, admin, or the senior it's escalated to may see it
    if (
        user.role != Role.admin
        and lead.assigned_to != user.id
        and lead.escalated_to_id != user.id
    ):
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead


@router.get("", response_model=list[LeadOut])
def list_leads(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    vertical_id: int = Depends(require_vertical),
    stage_id: int | None = None,
    assigned_to: str | None = None,
    product_id: int | None = None,
    source: str | None = None,
    q: str | None = Query(None, description="search name/email/phone/company"),
    activity_on: str | None = Query(
        None, description="YYYY-MM-DD (IST): only leads acted on that date"
    ),
    activity_by: int | None = Query(
        None, description="restrict activity_on to this member (actor)"
    ),
    escalated_to_me: bool = Query(
        False, description="only open senior follow-ups escalated to me"
    ),
    limit: int = Query(5000, le=10000),
    offset: int = 0,
):
    stmt = (
        select(Lead)
        .options(
            joinedload(Lead.assignee),
            joinedload(Lead.product),
            joinedload(Lead.escalated_to),
            joinedload(Lead.escalated_by),
        )
        .where(Lead.vertical_id == vertical_id)
    )

    # Members see their own leads plus any open senior follow-ups escalated to them
    if user.role != Role.admin:
        stmt = stmt.where(
            or_(
                Lead.assigned_to == user.id,
                and_(
                    Lead.escalated_to_id == user.id,
                    Lead.escalation_status == "open",
                ),
            )
        )
    elif assigned_to == "unassigned":
        stmt = stmt.where(Lead.assigned_to.is_(None))
    elif assigned_to is not None:
        stmt = stmt.where(Lead.assigned_to == int(assigned_to))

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

    # "Worked on X date" — leads with an activity_log entry or comment on that
    # IST day, optionally by a specific member (the actor). Lets an admin see
    # exactly which leads a member touched on a given day.
    if activity_on:
        try:
            day = date_cls.fromisoformat(activity_on)
        except ValueError:
            raise HTTPException(
                status_code=400, detail="activity_on must be YYYY-MM-DD"
            )
        start = datetime.combine(day, time.min, tzinfo=IST)
        end = start + timedelta(days=1)
        act = select(ActivityLog.lead_id).where(
            ActivityLog.created_at >= start, ActivityLog.created_at < end
        )
        com = select(Comment.lead_id).where(
            Comment.created_at >= start, Comment.created_at < end
        )
        if activity_by is not None:
            act = act.where(ActivityLog.user_id == activity_by)
            com = com.where(Comment.user_id == activity_by)
        stmt = stmt.where(or_(Lead.id.in_(act), Lead.id.in_(com)))

    if escalated_to_me:
        stmt = stmt.where(
            Lead.escalated_to_id == user.id, Lead.escalation_status == "open"
        )

    stmt = stmt.order_by(Lead.created_at.desc()).limit(limit).offset(offset)
    return db.scalars(stmt).all()


@router.get("/members", response_model=list[AssigneeOut])
def assignable_members(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    vertical_id: int = Depends(require_vertical),
):
    """Active people who can take a senior escalation in this vertical — members
    of the vertical plus all admins. Available to any user (for the picker)."""
    return db.scalars(
        select(User)
        .where(
            User.active.is_(True),
            or_(User.role == Role.admin, User.verticals.any(id=vertical_id)),
        )
        .order_by(User.name)
    ).all()


@router.get("/{lead_id}", response_model=LeadOut)
def get_lead(
    lead_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return _visible_lead_or_404(db, lead_id, user)


@router.post("/{lead_id}/escalate", response_model=LeadOut)
def escalate_lead(
    lead_id: int,
    payload: EscalateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Flag a lead for a senior's follow-up. Owner keeps the lead; the senior
    gets it in their 'Senior follow-ups' queue. Any owner (or admin) may do it."""
    lead = _visible_lead_or_404(db, lead_id, user)
    if user.role != Role.admin and lead.assigned_to != user.id:
        raise HTTPException(
            status_code=403, detail="Only the lead owner can assign to a senior"
        )
    senior = db.get(User, payload.to_user_id)
    if not senior or not senior.active:
        raise HTTPException(status_code=404, detail="Selected member not found")
    if senior.id == lead.assigned_to:
        raise HTTPException(
            status_code=400, detail="Lead is already owned by that member"
        )
    if lead.vertical_id not in user_vertical_ids(db, senior):
        raise HTTPException(
            status_code=400, detail="That member has no access to this vertical"
        )
    lead.escalated_to_id = senior.id
    lead.escalated_by_id = user.id
    lead.escalated_at = datetime.now(timezone.utc)
    lead.escalation_note = payload.note
    lead.escalation_status = "open"
    lead.escalation_resolved_at = None
    note_suffix = f": {payload.note}" if payload.note else ""
    activity.log(
        db, lead.id, user.id, "escalated",
        f"Assigned to {senior.name} for senior follow-up{note_suffix}",
    )
    notify(
        db, senior.id, "escalated",
        f"Senior follow-up: {lead.name}",
        body=payload.note or f"{user.name} asked you to follow up.",
        lead_id=lead.id,
    )
    db.commit()
    db.refresh(lead)
    return lead


@router.post("/{lead_id}/resolve-escalation", response_model=LeadOut)
def resolve_escalation(
    lead_id: int,
    payload: ResolveEscalationRequest = ResolveEscalationRequest(),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Mark a senior follow-up done. The senior, the owner, or an admin may resolve.
    The resolver may optionally move the lead to a new stage in the same action."""
    lead = _visible_lead_or_404(db, lead_id, user)
    if lead.escalation_status != "open":
        raise HTTPException(status_code=400, detail="No open senior follow-up")
    if user.role != Role.admin and user.id not in (
        lead.escalated_to_id,
        lead.assigned_to,
    ):
        raise HTTPException(status_code=403, detail="Not allowed to resolve this")

    if payload.stage_id is not None and payload.stage_id != lead.stage_id:
        new_stage = db.get(Stage, payload.stage_id)
        if not new_stage or new_stage.vertical_id != lead.vertical_id:
            raise HTTPException(
                status_code=400, detail="Stage belongs to a different vertical"
            )
        old_stage = db.get(Stage, lead.stage_id)
        lead.stage_id = payload.stage_id
        activity.log(
            db, lead.id, user.id, "stage_changed",
            f"{old_stage.name if old_stage else '?'} → {new_stage.name}",
        )
        if lead.assigned_to and lead.assigned_to != user.id:
            notify(
                db, lead.assigned_to, "stage_changed",
                f"{lead.name} moved to {new_stage.name}",
                lead_id=lead.id,
            )

    lead.escalation_status = "resolved"
    lead.escalation_resolved_at = datetime.now(timezone.utc)
    activity.log(
        db, lead.id, user.id, "escalation_resolved",
        f"Senior follow-up resolved by {user.name}",
    )
    if lead.escalated_by_id and lead.escalated_by_id != user.id:
        notify(
            db, lead.escalated_by_id, "escalation_resolved",
            f"Senior follow-up done: {lead.name}",
            lead_id=lead.id,
        )
    db.commit()
    db.refresh(lead)
    return lead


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
