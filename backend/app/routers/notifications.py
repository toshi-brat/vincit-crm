from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import get_current_user
from ..models import Lead, Notification, Stage, User
from ..schemas import NotificationOut, NotificationSummary

router = APIRouter(prefix="/notifications", tags=["notifications"])

IST = timezone(timedelta(hours=5, minutes=30))


@router.get("", response_model=list[NotificationOut])
def list_notifications(
    limit: int = 30,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = (
        select(Notification)
        .options(joinedload(Notification.lead))
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(min(limit, 100))
    )
    rows = db.scalars(stmt).all()
    return [
        NotificationOut(
            id=n.id,
            lead_id=n.lead_id,
            lead_vertical_id=n.lead.vertical_id if n.lead else None,
            type=n.type,
            title=n.title,
            body=n.body,
            read_at=n.read_at,
            created_at=n.created_at,
        )
        for n in rows
    ]


@router.get("/summary", response_model=NotificationSummary)
def summary(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Bell badge data: unread events + live overdue/due-today counts across
    every vertical the user works in (not just the one currently open)."""
    unread = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == user.id, Notification.read_at.is_(None)
            )
        )
        or 0
    )

    today = datetime.now(IST).date()
    terminal_ids = set(
        db.scalars(
            select(Stage.id).where(
                (Stage.is_won.is_(True)) | (Stage.is_lost.is_(True))
            )
        ).all()
    )
    base = select(Lead).where(Lead.assigned_to == user.id)
    if terminal_ids:
        base = base.where(Lead.stage_id.notin_(terminal_ids))

    overdue = (
        db.scalar(
            select(func.count()).select_from(
                base.where(
                    Lead.follow_up_at.is_not(None), Lead.follow_up_at < today
                ).subquery()
            )
        )
        or 0
    )
    due_today = (
        db.scalar(
            select(func.count()).select_from(
                base.where(Lead.follow_up_at == today).subquery()
            )
        )
        or 0
    )

    return {"unread": unread, "overdue": overdue, "due_today": due_today}


@router.post("/{notification_id}/read")
def mark_read(
    notification_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    n = db.get(Notification, notification_id)
    if not n or n.user_id != user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    if not n.read_at:
        n.read_at = datetime.now(timezone.utc)
        db.commit()
    return {"status": "ok"}


@router.post("/read-all")
def mark_all_read(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.execute(
        Notification.__table__.update()
        .where(Notification.user_id == user.id, Notification.read_at.is_(None))
        .values(read_at=datetime.now(timezone.utc))
    )
    db.commit()
    return {"status": "ok"}
