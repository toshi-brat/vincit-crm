from datetime import date as date_cls, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import require_admin, require_vertical
from ..models import ActivityLog, Comment, Lead, LoginLog, User
from ..schemas import (
    DailyMemberSummary,
    DailyReportOut,
    DailyTimelineItem,
    LoginEntry,
)

router = APIRouter(prefix="/daily-report", tags=["daily-report"])

# Business runs in India — anchor day boundaries to IST, same as My Day.
IST = timezone(timedelta(hours=5, minutes=30))


def _day_bounds(day: date_cls) -> tuple[datetime, datetime]:
    start = datetime.combine(day, time.min, tzinfo=IST)
    return start, start + timedelta(days=1)


def _parse_date(value: str | None) -> date_cls:
    if not value:
        return datetime.now(IST).date()
    try:
        return date_cls.fromisoformat(value)
    except ValueError:
        raise HTTPException(status_code=400, detail="date must be YYYY-MM-DD")


@router.get("/summary", response_model=DailyReportOut)
def daily_summary(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
    vertical_id: int = Depends(require_vertical),
    date: str | None = Query(None, description="YYYY-MM-DD, defaults to today (IST)"),
):
    day = _parse_date(date)
    start, end = _day_bounds(day)

    members = db.scalars(
        select(User).where(User.verticals.any(id=vertical_id), User.active.is_(True))
    ).all()

    activity_rows = db.execute(
        select(ActivityLog.user_id, ActivityLog.action, ActivityLog.lead_id)
        .join(Lead, Lead.id == ActivityLog.lead_id)
        .where(
            Lead.vertical_id == vertical_id,
            ActivityLog.created_at >= start,
            ActivityLog.created_at < end,
        )
    ).all()

    comment_counts = dict(
        db.execute(
            select(Comment.user_id, func.count(Comment.id))
            .join(Lead, Lead.id == Comment.lead_id)
            .where(
                Lead.vertical_id == vertical_id,
                Comment.created_at >= start,
                Comment.created_at < end,
            )
            .group_by(Comment.user_id)
        ).all()
    )

    logins_by_user: dict[int, list[LoginEntry]] = {}
    for row in db.scalars(
        select(LoginLog)
        .where(LoginLog.created_at >= start, LoginLog.created_at < end)
        .order_by(LoginLog.created_at)
    ):
        logins_by_user.setdefault(row.user_id, []).append(
            LoginEntry(at=row.created_at, ip_address=row.ip_address)
        )

    per_user: dict[int, dict] = {}
    for user_id, action, lead_id in activity_rows:
        if user_id is None:
            continue
        agg = per_user.setdefault(
            user_id,
            {
                "leads_created": 0,
                "stage_changes": 0,
                "leads_assigned": 0,
                "follow_ups_set": 0,
                "total_actions": 0,
                "leads_touched": set(),
            },
        )
        agg["total_actions"] += 1
        agg["leads_touched"].add(lead_id)
        if action == "created":
            agg["leads_created"] += 1
        elif action == "stage_changed":
            agg["stage_changes"] += 1
        elif action == "assigned":
            agg["leads_assigned"] += 1
        elif action == "follow_up":
            agg["follow_ups_set"] += 1

    result = []
    for member in members:
        agg = per_user.get(member.id, {})
        logins = logins_by_user.get(member.id, [])
        comments = comment_counts.get(member.id, 0)
        result.append(
            DailyMemberSummary(
                id=member.id,
                name=member.name,
                logins=logins,
                login_count=len(logins),
                first_login=logins[0].at if logins else None,
                last_login=logins[-1].at if logins else None,
                leads_created=agg.get("leads_created", 0),
                stage_changes=agg.get("stage_changes", 0),
                comments_added=comments,
                leads_assigned=agg.get("leads_assigned", 0),
                follow_ups_set=agg.get("follow_ups_set", 0),
                leads_touched=len(agg.get("leads_touched", set())),
                total_actions=agg.get("total_actions", 0) + comments,
            )
        )
    result.sort(key=lambda r: r.total_actions, reverse=True)
    return DailyReportOut(date=day.isoformat(), members=result)


@router.get("/timeline", response_model=list[DailyTimelineItem])
def daily_timeline(
    user_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
    vertical_id: int = Depends(require_vertical),
    date: str | None = Query(None),
):
    day = _parse_date(date)
    start, end = _day_bounds(day)

    items: list[DailyTimelineItem] = []

    activity_rows = db.scalars(
        select(ActivityLog)
        .options(joinedload(ActivityLog.lead))
        .join(Lead, Lead.id == ActivityLog.lead_id)
        .where(
            Lead.vertical_id == vertical_id,
            ActivityLog.user_id == user_id,
            ActivityLog.created_at >= start,
            ActivityLog.created_at < end,
        )
    ).all()
    for a in activity_rows:
        items.append(
            DailyTimelineItem(
                type="activity",
                at=a.created_at,
                lead_id=a.lead_id,
                lead_name=a.lead.name if a.lead else None,
                action=a.action,
                detail=a.detail,
            )
        )

    comment_rows = db.scalars(
        select(Comment)
        .options(joinedload(Comment.lead))
        .join(Lead, Lead.id == Comment.lead_id)
        .where(
            Lead.vertical_id == vertical_id,
            Comment.user_id == user_id,
            Comment.created_at >= start,
            Comment.created_at < end,
        )
    ).all()
    for c in comment_rows:
        items.append(
            DailyTimelineItem(
                type="comment",
                at=c.created_at,
                lead_id=c.lead_id,
                lead_name=c.lead.name if c.lead else None,
                action="comment",
                detail=c.body,
            )
        )

    for row in db.scalars(
        select(LoginLog).where(
            LoginLog.user_id == user_id,
            LoginLog.created_at >= start,
            LoginLog.created_at < end,
        )
    ):
        items.append(
            DailyTimelineItem(
                type="login", at=row.created_at, action="login",
                detail=row.ip_address,
            )
        )

    items.sort(key=lambda i: i.at)
    return items
