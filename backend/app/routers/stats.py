from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import Lead, Role, Stage, User

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/summary")
def summary(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    # Members only see their own numbers
    scope = [] if user.role == Role.admin else [Lead.assigned_to == user.id]

    total = db.scalar(select(func.count(Lead.id)).where(*scope)) or 0

    # By stage (include empty stages, ordered)
    stages = db.scalars(select(Stage).order_by(Stage.order)).all()
    counts = dict(
        db.execute(
            select(Lead.stage_id, func.count(Lead.id))
            .where(*scope)
            .group_by(Lead.stage_id)
        ).all()
    )
    by_stage = [
        {"name": s.name, "color": s.color, "count": counts.get(s.id, 0)}
        for s in stages
    ]

    # By source
    by_source = [
        {"source": src or "Unknown", "count": cnt}
        for src, cnt in db.execute(
            select(Lead.source, func.count(Lead.id))
            .where(*scope)
            .group_by(Lead.source)
            .order_by(func.count(Lead.id).desc())
        ).all()
    ]

    # By member (admin only)
    by_member = []
    if user.role == Role.admin:
        rows = db.execute(
            select(User.name, func.count(Lead.id))
            .join(Lead, Lead.assigned_to == User.id)
            .group_by(User.name)
            .order_by(func.count(Lead.id).desc())
        ).all()
        by_member = [{"name": n, "count": c} for n, c in rows]
        unassigned = db.scalar(
            select(func.count(Lead.id)).where(Lead.assigned_to.is_(None))
        )
        if unassigned:
            by_member.append({"name": "Unassigned", "count": unassigned})

    won = sum(s["count"] for s, m in zip(by_stage, stages) if m.is_won)
    lost = sum(s["count"] for s, m in zip(by_stage, stages) if m.is_lost)

    return {
        "total_leads": total,
        "won": won,
        "lost": lost,
        "by_stage": by_stage,
        "by_source": by_source,
        "by_member": by_member,
    }
