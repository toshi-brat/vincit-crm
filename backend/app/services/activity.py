from sqlalchemy.orm import Session

from ..models import ActivityLog


def log(db: Session, lead_id: int, user_id: int | None, action: str, detail: str | None = None) -> None:
    """Record a lead activity. Caller commits."""
    db.add(
        ActivityLog(lead_id=lead_id, user_id=user_id, action=action, detail=detail)
    )
