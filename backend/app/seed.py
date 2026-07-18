from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import CounsellingRound, Module, Role, Stage, User, Vertical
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

DEFAULT_COUNSELLING_ROUNDS = [
    {
        "round_key": "round1",
        "round_label": "AIQ Round 1",
        "typical_window": "July–August",
        "what_happens": "Initial allotment based on choices filled and rank. Candidates report to the allotted college or wait for a possible upgrade.",
        "what_changes_template": "The tightest closing ranks of the whole cycle — if {category} category isn't comfortably in reach here, don't set the expectation of a Round 1 seat in {state}.",
        "order_index": 0,
    },
    {
        "round_key": "round2",
        "round_label": "AIQ Round 2",
        "typical_window": "August",
        "what_happens": "Upgrades from Round 1 seats free up vacancies. Candidates who didn't report or who upgraded release seats back into the pool.",
        "what_changes_template": "Historically the single biggest jump in closing rank of any round — Round 1 toppers upgrading out opens real room for borderline {category}-category candidates in {state}.",
        "order_index": 1,
    },
    {
        "round_key": "round3",
        "round_label": "AIQ Round 3",
        "typical_window": "August–September",
        "what_happens": "A further round on remaining AIQ seats. Movement is smaller than Round 1→2 but still meaningful.",
        "what_changes_template": "Closing ranks keep loosening for {category} category, though the pace of change slows compared to Round 2 — check {state}'s parallel state-quota round too.",
        "order_index": 2,
    },
    {
        "round_key": "stray",
        "round_label": "Round 4 (Stray Vacancy)",
        "typical_window": "September",
        "what_happens": "Remaining seats after Round 3 no-shows/defaults are opened as stray vacancies.",
        "what_changes_template": "The list mostly stabilizes by this point for {category} category — expect only marginal further movement, not another big jump.",
        "order_index": 3,
    },
    {
        "round_key": "special_stray",
        "round_label": "Round 5 (Special Stray)",
        "typical_window": "September–October",
        "what_happens": "Final round. Only seats left vacant from reporting defaults across all prior rounds are offered.",
        "what_changes_template": "Last resort for {category} category — very limited college choice remains, and availability is unpredictable.",
        "order_index": 4,
    },
    {
        "round_key": "state_parallel",
        "round_label": "State Counselling (parallel)",
        "typical_window": "Aug–Nov, runs alongside AIQ",
        "what_happens": "Each state runs its own counselling authority and timeline, separate from MCC's AIQ process.",
        "what_changes_template": "Register for {state}'s own state counselling separately and immediately — don't rely on AIQ alone; missing the state registration window is a common, avoidable mistake.",
        "order_index": 5,
    },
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


def seed_counselling_rounds(db: Session) -> None:
    """Seed the default MCC/state counselling round explainer content, once."""
    existing = {r.round_key for r in db.scalars(select(CounsellingRound)).all()}
    for r in DEFAULT_COUNSELLING_ROUNDS:
        if r["round_key"] not in existing:
            db.add(CounsellingRound(**r))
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
