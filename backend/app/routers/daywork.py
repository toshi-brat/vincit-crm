from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import get_current_user, require_vertical
from ..models import Lead, Role, Stage, User
from ..schemas import LeadOut

router = APIRouter(prefix="/daywork", tags=["daywork"])

# Business runs in India — anchor "today" to IST so day boundaries feel right.
IST = timezone(timedelta(hours=5, minutes=30))

# A lead past the first stage, with no follow-up scheduled, that hasn't been
# touched in this many days is "falling through the cracks".
STALE_DAYS = 3


def _today() -> "datetime.date":
    return datetime.now(IST).date()


@router.get("")
def my_day(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    vertical_id: int = Depends(require_vertical),
    user_id: int | None = None,
):
    """The action board for the active vertical. Admins may pass user_id to
    view another member's board; everyone else always sees their own."""
    target = user
    if user_id is not None and user_id != user.id:
        if user.role != Role.admin:
            raise HTTPException(status_code=403, detail="Admin access required")
        target = db.get(User, user_id)
        if not target:
            raise HTTPException(status_code=404, detail="User not found")

    today = _today()
    horizon = today + timedelta(days=7)

    # Active (non-won/lost) stages in this vertical
    terminal_ids = set(
        db.scalars(
            select(Stage.id).where(
                Stage.vertical_id == vertical_id,
                (Stage.is_won.is_(True)) | (Stage.is_lost.is_(True)),
            )
        ).all()
    )
    first_stage_id = db.scalar(
        select(Stage.id)
        .where(Stage.vertical_id == vertical_id)
        .order_by(Stage.order)
        .limit(1)
    )

    base = (
        select(Lead)
        .options(joinedload(Lead.assignee), joinedload(Lead.product))
        .where(Lead.vertical_id == vertical_id, Lead.assigned_to == target.id)
    )
    if terminal_ids:
        base = base.where(Lead.stage_id.notin_(terminal_ids))

    def out(rows):
        return [LeadOut.model_validate(r) for r in rows]

    # Senior follow-ups: leads someone else owns but escalated to this person
    senior_followups = db.scalars(
        select(Lead)
        .options(
            joinedload(Lead.assignee),
            joinedload(Lead.product),
            joinedload(Lead.escalated_by),
        )
        .where(
            Lead.vertical_id == vertical_id,
            Lead.escalated_to_id == target.id,
            Lead.escalation_status == "open",
        )
        .order_by(Lead.escalated_at)
    ).all()

    overdue = db.scalars(
        base.where(Lead.follow_up_at.is_not(None), Lead.follow_up_at < today).order_by(
            Lead.follow_up_at
        )
    ).all()
    due_today = db.scalars(
        base.where(Lead.follow_up_at == today).order_by(Lead.name)
    ).all()
    upcoming = db.scalars(
        base.where(
            Lead.follow_up_at > today, Lead.follow_up_at <= horizon
        ).order_by(Lead.follow_up_at)
    ).all()
    # New / untouched: no follow-up set, still in the first stage
    needs_action = db.scalars(
        base.where(
            Lead.follow_up_at.is_(None), Lead.stage_id == first_stage_id
        ).order_by(Lead.created_at)
    ).all()
    # Stale: progressed past first contact, no follow-up scheduled, gone quiet
    stale_cutoff = datetime.now(timezone.utc) - timedelta(days=STALE_DAYS)
    stale = db.scalars(
        base.where(
            Lead.follow_up_at.is_(None),
            Lead.stage_id != first_stage_id,
            Lead.updated_at < stale_cutoff,
        ).order_by(Lead.updated_at)
    ).all()

    return {
        "date": today.isoformat(),
        "viewing": {"id": target.id, "name": target.name},
        "overdue": out(overdue),
        "today": out(due_today),
        "upcoming": out(upcoming),
        "needs_action": out(needs_action),
        "stale": out(stale),
        "senior_followups": out(senior_followups),
        "counts": {
            "overdue": len(overdue),
            "today": len(due_today),
            "upcoming": len(upcoming),
            "needs_action": len(needs_action),
            "stale": len(stale),
            "senior_followups": len(senior_followups),
        },
    }
