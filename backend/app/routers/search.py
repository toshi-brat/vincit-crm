from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import get_current_user, user_vertical_ids
from ..models import Lead, Role, User
from ..schemas import LeadOut

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=list[LeadOut])
def search_leads(
    q: str = Query(..., min_length=2),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Cross-vertical lookup by name/phone/email/company.

    Admins search every vertical; members are still limited to their own
    assigned leads, but across all verticals they're granted (not just the
    one currently active in the UI).
    """
    allowed = user_vertical_ids(db, user)
    if not allowed:
        return []
    like = f"%{q}%"
    stmt = (
        select(Lead)
        .options(joinedload(Lead.assignee), joinedload(Lead.product))
        .where(Lead.vertical_id.in_(allowed))
        .where(
            or_(
                Lead.name.ilike(like),
                Lead.email.ilike(like),
                Lead.phone.ilike(like),
                Lead.alt_phone.ilike(like),
                Lead.company.ilike(like),
            )
        )
    )
    if user.role != Role.admin:
        stmt = stmt.where(Lead.assigned_to == user.id)
    stmt = stmt.order_by(Lead.updated_at.desc()).limit(20)
    return db.scalars(stmt).all()
