from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import get_current_user
from ..models import Comment, Lead, Role, User
from ..schemas import CommentCreate, CommentOut
from ..services import activity
from ..services.notifications import notify

router = APIRouter(prefix="/leads/{lead_id}/comments", tags=["comments"])


def _visible_lead_or_404(db: Session, lead_id: int, user: User) -> Lead:
    lead = db.get(Lead, lead_id)
    # Owner, admin, or the senior it's escalated to may see it (mirrors leads router)
    if not lead or (
        user.role != Role.admin
        and lead.assigned_to != user.id
        and lead.escalated_to_id != user.id
    ):
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead


@router.get("", response_model=list[CommentOut])
def list_comments(
    lead_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _visible_lead_or_404(db, lead_id, user)
    stmt = (
        select(Comment)
        .options(joinedload(Comment.user))
        .where(Comment.lead_id == lead_id)
        .order_by(Comment.created_at.desc())
    )
    return db.scalars(stmt).all()


@router.post("", response_model=CommentOut, status_code=201)
def add_comment(
    lead_id: int,
    payload: CommentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _visible_lead_or_404(db, lead_id, user)
    body = payload.body.strip()
    if not body:
        raise HTTPException(status_code=400, detail="Comment cannot be empty")
    comment = Comment(lead_id=lead_id, user_id=user.id, body=body)
    db.add(comment)
    activity.log(db, lead_id, user.id, "commented", body[:80])

    lead = db.get(Lead, lead_id)
    if lead.assigned_to and lead.assigned_to != user.id:
        notify(
            db, lead.assigned_to, "comment",
            f"New comment on {lead.name}",
            body=body[:140],
            lead_id=lead_id,
        )

    db.commit()
    db.refresh(comment)
    return comment
