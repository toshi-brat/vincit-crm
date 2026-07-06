from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import Module, Role, Stage, User, Vertical
from .security import hash_password

DEFAULT_VERTICALS = [
    {"name": "MBBS", "slug": "mbbs", "color": "#0ea5e9", "order": 0},
    {"name": "Careers", "slug": "careers", "color": "#8b5cf6", "order": 1},
]

# Accounts/Resumes/Reports are added here as each module ships. New modules
# are deliberately NOT auto-granted to members — only admins see them
# implicitly; admin opts members in from Team.
DEFAULT_MODULES = [
    {"name": "CRM", "slug": "crm", "order": 0},
    {"name": "Reports", "slug": "reports", "order": 1},
    {"name": "Accounts", "slug": "accounts", "order": 2},
    {"name": "Resumes", "slug": "resumes", "order": 3},
]

DEFAULT_STAGES = [
    {"name": "New", "order": 0, "color": "#6366f1"},
    {"name": "Contacted", "order": 1, "color": "#0ea5e9"},
    {"name": "Qualified", "order": 2, "color": "#8b5cf6"},
    {"name": "Proposal", "order": 3, "color": "#f59e0b"},
    {"name": "Won", "order": 4, "color": "#22c55e", "is_won": True},
    {"name": "Lost", "order": 5, "color": "#ef4444", "is_lost": True},
]


def seed_verticals(db: Session) -> None:
    """Create default business lines on first run."""
    if db.scalar(select(Vertical).limit(1)):
        return
    for v in DEFAULT_VERTICALS:
        db.add(Vertical(**v))
    db.commit()


def seed_modules(db: Session) -> None:
    """Create default top-level modules on first run."""
    existing = {m.slug for m in db.scalars(select(Module)).all()}
    for m in DEFAULT_MODULES:
        if m["slug"] not in existing:
            db.add(Module(**m))
    db.commit()


def seed_stages(db: Session) -> None:
    """Give every vertical its own default pipeline on first run."""
    for vertical in db.scalars(select(Vertical)).all():
        has_stages = db.scalar(
            select(Stage).where(Stage.vertical_id == vertical.id).limit(1)
        )
        if has_stages:
            continue
        for s in DEFAULT_STAGES:
            db.add(Stage(vertical_id=vertical.id, **s))
    db.commit()


def seed_admin(db: Session) -> None:
    """Create the admin account from env on first run (idempotent). Admin gets all verticals."""
    existing = db.scalar(select(User).where(User.email == settings.admin_email))
    if existing:
        return
    admin = User(
        name=settings.admin_name,
        email=settings.admin_email,
        role=Role.admin,
        password_hash=hash_password(settings.admin_password),
        verticals=list(db.scalars(select(Vertical)).all()),
    )
    db.add(admin)
    db.commit()
