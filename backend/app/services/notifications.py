from sqlalchemy.orm import Session

from ..models import Notification


def notify(
    db: Session,
    user_id: int,
    type: str,
    title: str,
    body: str | None = None,
    lead_id: int | None = None,
) -> None:
    """Create an in-app notification. Caller commits."""
    db.add(
        Notification(
            user_id=user_id, lead_id=lead_id, type=type, title=title, body=body
        )
    )
