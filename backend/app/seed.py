from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import Role, User
from .security import hash_password


def seed_admin(db: Session) -> None:
    """Create the admin account from env on first run (idempotent)."""
    existing = db.scalar(select(User).where(User.email == settings.admin_email))
    if existing:
        return
    admin = User(
        name=settings.admin_name,
        email=settings.admin_email,
        role=Role.admin,
        password_hash=hash_password(settings.admin_password),
    )
    db.add(admin)
    db.commit()
