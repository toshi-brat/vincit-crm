from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user, require_admin, require_vertical
from ..models import ActivityLog, Lead, Product, Role, Stage, User

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/summary")
def summary(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    vertical_id: int = Depends(require_vertical),
):
    # Everything is scoped to the active vertical; members also see only their own
    scope = [Lead.vertical_id == vertical_id]
    if user.role != Role.admin:
        scope.append(Lead.assigned_to == user.id)

    total = db.scalar(select(func.count(Lead.id)).where(*scope)) or 0

    # By stage (include empty stages, ordered) — stages of this vertical only
    stages = db.scalars(
        select(Stage).where(Stage.vertical_id == vertical_id).order_by(Stage.order)
    ).all()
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

    # By product (interest per university / visa type)
    by_product = [
        {"name": pname or "No product", "count": cnt}
        for pname, cnt in db.execute(
            select(Product.name, func.count(Lead.id))
            .join(Lead, Lead.product_id == Product.id)
            .where(*scope)
            .group_by(Product.name)
            .order_by(func.count(Lead.id).desc())
        ).all()
    ]
    no_product = db.scalar(
        select(func.count(Lead.id)).where(*scope, Lead.product_id.is_(None))
    )
    if no_product:
        by_product.append({"name": "Not set", "count": no_product})

    # By member (admin only)
    by_member = []
    if user.role == Role.admin:
        rows = db.execute(
            select(User.name, func.count(Lead.id))
            .join(Lead, Lead.assigned_to == User.id)
            .where(Lead.vertical_id == vertical_id)
            .group_by(User.name)
            .order_by(func.count(Lead.id).desc())
        ).all()
        by_member = [{"name": n, "count": c} for n, c in rows]
        unassigned = db.scalar(
            select(func.count(Lead.id)).where(
                Lead.vertical_id == vertical_id, Lead.assigned_to.is_(None)
            )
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
        "by_product": by_product,
        "by_member": by_member,
    }


@router.get("/team")
def team_performance(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
    vertical_id: int = Depends(require_vertical),
):
    """Per-member performance: volume, win rate, and avg time-to-first-touch."""
    stages = db.scalars(
        select(Stage).where(Stage.vertical_id == vertical_id)
    ).all()
    won_ids = {s.id for s in stages if s.is_won}
    lost_ids = {s.id for s in stages if s.is_lost}

    members = db.scalars(
        select(User).where(User.verticals.any(id=vertical_id), User.active.is_(True))
    ).all()

    # First non-"created" activity per lead (i.e. first real touch)
    first_touch = (
        select(
            ActivityLog.lead_id,
            func.min(ActivityLog.created_at).label("first_at"),
        )
        .where(ActivityLog.action != "created")
        .group_by(ActivityLog.lead_id)
        .subquery()
    )
    response_rows = dict(
        db.execute(
            select(
                Lead.assigned_to,
                func.avg(
                    func.extract("epoch", first_touch.c.first_at - Lead.created_at)
                    / 3600.0
                ),
            )
            .join(first_touch, first_touch.c.lead_id == Lead.id)
            .where(Lead.vertical_id == vertical_id, Lead.assigned_to.is_not(None))
            .group_by(Lead.assigned_to)
        ).all()
    )

    rows = db.execute(
        select(Lead.assigned_to, Lead.stage_id, func.count(Lead.id))
        .where(Lead.vertical_id == vertical_id, Lead.assigned_to.is_not(None))
        .group_by(Lead.assigned_to, Lead.stage_id)
    ).all()
    per_member: dict[int, dict] = {}
    for assigned_to, stage_id, cnt in rows:
        m = per_member.setdefault(assigned_to, {"total": 0, "won": 0, "lost": 0})
        m["total"] += cnt
        if stage_id in won_ids:
            m["won"] += cnt
        elif stage_id in lost_ids:
            m["lost"] += cnt

    result = []
    for member in members:
        m = per_member.get(member.id, {"total": 0, "won": 0, "lost": 0})
        decided = m["won"] + m["lost"]
        avg_hours = response_rows.get(member.id)
        result.append(
            {
                "id": member.id,
                "name": member.name,
                "total": m["total"],
                "won": m["won"],
                "lost": m["lost"],
                "win_rate": round(m["won"] / decided * 100) if decided else None,
                "avg_response_hours": round(avg_hours, 1) if avg_hours else None,
            }
        )
    result.sort(key=lambda r: r["total"], reverse=True)
    return result
