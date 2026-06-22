from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import Role, Stage, User
from .security import hash_password

DEFAULT_STAGES = [
    {"name": "New", "order": 0, "color": "#6366f1"},
    {"name": "Contacted", "order": 1, "color": "#0ea5e9"},
    {"name": "Qualified", "order": 2, "color": "#8b5cf6"},
    {"name": "Proposal", "order": 3, "color": "#f59e0b"},
    {"name": "Won", "order": 4, "color": "#22c55e", "is_won": True},
    {"name": "Lost", "order": 5, "color": "#ef4444", "is_lost": True},
]


def seed_stages(db: Session) -> None:
    """Create the default pipeline on first run (admin can edit later)."""
    if db.scalar(select(Stage).limit(1)):
        return
    for s in DEFAULT_STAGES:
        db.add(Stage(**s))
    db.commit()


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
