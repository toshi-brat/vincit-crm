import enum
from datetime import date, datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Date,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Role(str, enum.Enum):
    admin = "admin"
    member = "member"


# Which verticals (business lines) a member may access. Admins implicitly see all.
user_verticals = Table(
    "user_verticals",
    Base.metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column(
        "vertical_id",
        ForeignKey("verticals.id", ondelete="CASCADE"),
        primary_key=True,
    ),
)


class Vertical(Base):
    """A business line — e.g. MBBS, Careers. Segregates leads and pipelines."""

    __tablename__ = "verticals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    slug: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    color: Mapped[str] = mapped_column(String(20), default="#6366f1")
    order: Mapped[int] = mapped_column(Integer, default=0)


# Which top-level modules (CRM, Accounts, Resumes, Reports) a member may open.
# Admins implicitly see all. Distinct from user_verticals, which segregates
# business lines *within* the CRM module.
user_modules = Table(
    "user_modules",
    Base.metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column(
        "module_id",
        ForeignKey("modules.id", ondelete="CASCADE"),
        primary_key=True,
    ),
)


class Module(Base):
    """A top-level app area — CRM, Accounts, Resumes, Reports."""

    __tablename__ = "modules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    slug: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    order: Mapped[int] = mapped_column(Integer, default=0)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[Role] = mapped_column(Enum(Role), default=Role.member)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    verticals: Mapped[list["Vertical"]] = relationship(secondary=user_verticals)
    modules: Mapped[list["Module"]] = relationship(secondary=user_modules)


class Stage(Base):
    __tablename__ = "stages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    order: Mapped[int] = mapped_column(Integer, default=0)
    color: Mapped[str] = mapped_column(String(20), default="#6366f1")
    is_won: Mapped[bool] = mapped_column(Boolean, default=False)
    is_lost: Mapped[bool] = mapped_column(Boolean, default=False)
    vertical_id: Mapped[int] = mapped_column(
        ForeignKey("verticals.id"), index=True
    )

    leads: Mapped[list["Lead"]] = relationship(back_populates="stage")


class Product(Base):
    """Offering inside a vertical — university (MBBS) or visa type (Careers)."""

    __tablename__ = "products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    vertical_id: Mapped[int] = mapped_column(ForeignKey("verticals.id"), index=True)
    name: Mapped[str] = mapped_column(String(160))
    country: Mapped[str | None] = mapped_column(String(80), nullable=True)
    price: Mapped[str | None] = mapped_column(String(100), nullable=True)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    # Counselling-tool fields (MBBS abroad + India-private catalog entries)
    kind: Mapped[str] = mapped_column(String(30), default="abroad_university")
    budget_min_lakh: Mapped[int | None] = mapped_column(Integer, nullable=True)
    budget_max_lakh: Mapped[int | None] = mapped_column(Integer, nullable=True)
    duration_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
    medium: Mapped[str | None] = mapped_column(String(60), nullable=True)
    fmge_pass_rate: Mapped[str | None] = mapped_column(String(20), nullable=True)
    nmc_recognized: Mapped[bool] = mapped_column(Boolean, default=True)
    wdoms_listed: Mapped[bool] = mapped_column(Boolean, default=True)

    # Fee-breakdown catalogue (abroad universities). Amounts in `fee_currency`.
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    fee_currency: Mapped[str] = mapped_column(String(8), default="USD")
    tuition_fee: Mapped[int | None] = mapped_column(Integer, nullable=True)   # per year
    mess_fee: Mapped[int | None] = mapped_column(Integer, nullable=True)      # per year
    hostel_fee: Mapped[int | None] = mapped_column(Integer, nullable=True)    # per year
    otc_fee: Mapped[int | None] = mapped_column(Integer, nullable=True)       # one-time
    counselling_fee: Mapped[int | None] = mapped_column(Integer, nullable=True)  # one-time
    trc_fee: Mapped[int | None] = mapped_column(Integer, nullable=True)       # one-time
    fmge_exam_fee: Mapped[int | None] = mapped_column(Integer, nullable=True)  # per year
    recognised_by: Mapped[str | None] = mapped_column(String(160), nullable=True)
    tagline: Mapped[str | None] = mapped_column(String(200), nullable=True)
    highlights: Mapped[str | None] = mapped_column(Text, nullable=True)  # one bullet per line

    # Brochure imagery — filenames under DATA_DIR/product_images (volume-backed)
    logo_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    photo_path: Mapped[str | None] = mapped_column(String(255), nullable=True)


class IndiaCollegeCutoff(Base):
    """Verified NEET closing-rank data for India govt/private MBBS admission, sourced
    from official MCC/state counselling PDFs. Backs the counselling screener tool."""

    __tablename__ = "india_college_cutoffs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    college_name: Mapped[str] = mapped_column(String(200))
    college_type: Mapped[str] = mapped_column(String(30))  # central_govt | state_govt | deemed | state_private
    state: Mapped[str | None] = mapped_column(String(60), nullable=True)
    quota: Mapped[str] = mapped_column(String(30))  # AIQ | state | management | nri
    category: Mapped[str] = mapped_column(String(10))  # General | OBC | SC | ST | EWS | PwD
    round: Mapped[str] = mapped_column(String(20))  # round1 | round2 | mopup | stray
    year: Mapped[int] = mapped_column(Integer)
    closing_rank: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    closing_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    annual_fee: Mapped[str | None] = mapped_column(String(60), nullable=True)
    seats: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class CounsellingRound(Base):
    """Admin-editable reference content explaining what happens/changes at each
    MCC/state counselling round. Backs the borderline-govt guidance block."""

    __tablename__ = "counselling_rounds_playbook"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    round_key: Mapped[str] = mapped_column(String(20), unique=True)
    round_label: Mapped[str] = mapped_column(String(60))
    typical_window: Mapped[str | None] = mapped_column(String(40), nullable=True)
    what_happens: Mapped[str] = mapped_column(Text)
    what_changes_template: Mapped[str] = mapped_column(Text)
    order_index: Mapped[int] = mapped_column(Integer, default=0)


class Lead(Base):
    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    email: Mapped[str | None] = mapped_column(String(255), index=True, nullable=True)
    phone: Mapped[str | None] = mapped_column(String(50), index=True, nullable=True)
    company: Mapped[str | None] = mapped_column(String(160), nullable=True)
    source: Mapped[str | None] = mapped_column(String(80), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    location: Mapped[str | None] = mapped_column(String(255), nullable=True)
    neet_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    neet_exam_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    preferred_countries: Mapped[str | None] = mapped_column(String(255), nullable=True)
    alt_phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    budget: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # Careers vertical specifics
    age: Mapped[str | None] = mapped_column(String(20), nullable=True)
    experience: Mapped[str | None] = mapped_column(String(160), nullable=True)
    qualification: Mapped[str | None] = mapped_column(String(160), nullable=True)
    profile: Mapped[str | None] = mapped_column(String(160), nullable=True)

    # Day work: when to next follow up, and what to do
    follow_up_at: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    next_action: Mapped[str | None] = mapped_column(String(255), nullable=True)

    vertical_id: Mapped[int] = mapped_column(
        ForeignKey("verticals.id"), index=True
    )
    stage_id: Mapped[int] = mapped_column(ForeignKey("stages.id"))
    product_id: Mapped[int | None] = mapped_column(
        ForeignKey("products.id"), nullable=True, index=True
    )
    assigned_to: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True, index=True
    )

    # Senior escalation: owner (assigned_to) keeps the lead but flags it for a
    # senior's follow-up. Orthogonal to stage — the funnel position is unchanged.
    escalated_to_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True, index=True
    )
    escalated_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True
    )
    escalated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    escalation_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    escalation_status: Mapped[str | None] = mapped_column(
        String(12), nullable=True, index=True
    )  # open | resolved | None (never escalated)
    escalation_resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    stage: Mapped["Stage"] = relationship(back_populates="leads")
    product: Mapped["Product | None"] = relationship()
    assignee: Mapped["User | None"] = relationship(foreign_keys=[assigned_to])
    escalated_to: Mapped["User | None"] = relationship(foreign_keys=[escalated_to_id])
    escalated_by: Mapped["User | None"] = relationship(foreign_keys=[escalated_by_id])
    vertical: Mapped["Vertical"] = relationship()


class LoginLog(Base):
    """One row per successful login — lets admins see when members signed in."""

    __tablename__ = "login_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    ip_address: Mapped[str | None] = mapped_column(String(60), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, index=True
    )

    user: Mapped["User"] = relationship()


class Comment(Base):
    __tablename__ = "comments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lead_id: Mapped[int] = mapped_column(ForeignKey("leads.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped["User"] = relationship()
    lead: Mapped["Lead"] = relationship()


class ActivityLog(Base):
    __tablename__ = "activity_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lead_id: Mapped[int] = mapped_column(ForeignKey("leads.id"), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(60))
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped["User | None"] = relationship()
    lead: Mapped["Lead"] = relationship()


class ImportBatch(Base):
    __tablename__ = "imports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    filename: Mapped[str] = mapped_column(String(255))
    uploaded_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    row_count: Mapped[int] = mapped_column(Integer, default=0)
    created_count: Mapped[int] = mapped_column(Integer, default=0)
    skipped_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Notification(Base):
    """In-app notification for a user — assignment, comment, or stage change
    made by someone else on a lead they own."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    lead_id: Mapped[int | None] = mapped_column(
        ForeignKey("leads.id"), nullable=True, index=True
    )
    type: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(255))
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    read_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, index=True
    )

    lead: Mapped["Lead | None"] = relationship()


class ReportTemplate(Base):
    """An uploaded .docx template with {{ placeholder }} fields, filled in
    from a won lead's data to produce a client report."""

    __tablename__ = "report_templates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    vertical_id: Mapped[int] = mapped_column(ForeignKey("verticals.id"), index=True)
    name: Mapped[str] = mapped_column(String(160))
    filename: Mapped[str] = mapped_column(String(255))
    storage_path: Mapped[str] = mapped_column(String(500))
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class GeneratedReport(Base):
    """Audit trail + re-download history of reports produced from templates."""

    __tablename__ = "generated_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lead_id: Mapped[int] = mapped_column(ForeignKey("leads.id"), index=True)
    template_id: Mapped[int] = mapped_column(ForeignKey("report_templates.id"))
    generated_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    storage_path: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    template: Mapped["ReportTemplate"] = relationship()
    lead: Mapped["Lead"] = relationship()


class InvoiceStatus(str, enum.Enum):
    draft = "draft"
    sent = "sent"
    paid = "paid"
    cancelled = "cancelled"


class Invoice(Base):
    """A client invoice, optionally linked back to the won lead it billed.
    Client details are snapshotted here so the invoice stays stable even if
    the lead record changes later."""

    __tablename__ = "invoices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    vertical_id: Mapped[int] = mapped_column(ForeignKey("verticals.id"), index=True)
    lead_id: Mapped[int | None] = mapped_column(
        ForeignKey("leads.id"), nullable=True, index=True
    )
    number: Mapped[str] = mapped_column(String(40), unique=True, index=True)

    client_name: Mapped[str] = mapped_column(String(160))
    client_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    client_phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    client_address: Mapped[str | None] = mapped_column(Text, nullable=True)

    issue_date: Mapped[date] = mapped_column(Date)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    currency: Mapped[str] = mapped_column(String(10), default="INR")
    tax_percent: Mapped[float] = mapped_column(Float, default=0)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[InvoiceStatus] = mapped_column(
        Enum(InvoiceStatus), default=InvoiceStatus.draft
    )

    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    lead: Mapped["Lead | None"] = relationship()
    lines: Mapped[list["InvoiceLine"]] = relationship(
        back_populates="invoice", cascade="all, delete-orphan", order_by="InvoiceLine.id"
    )
    payments: Mapped[list["Payment"]] = relationship(
        back_populates="invoice", cascade="all, delete-orphan", order_by="Payment.paid_on"
    )


class InvoiceLine(Base):
    __tablename__ = "invoice_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    invoice_id: Mapped[int] = mapped_column(
        ForeignKey("invoices.id", ondelete="CASCADE"), index=True
    )
    description: Mapped[str] = mapped_column(String(255))
    quantity: Mapped[float] = mapped_column(Float, default=1)
    unit_price: Mapped[float] = mapped_column(Float, default=0)

    invoice: Mapped["Invoice"] = relationship(back_populates="lines")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    invoice_id: Mapped[int] = mapped_column(
        ForeignKey("invoices.id", ondelete="CASCADE"), index=True
    )
    amount: Mapped[float] = mapped_column(Float)
    paid_on: Mapped[date] = mapped_column(Date)
    method: Mapped[str] = mapped_column(String(30), default="bank")
    reference: Mapped[str | None] = mapped_column(String(120), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    invoice: Mapped["Invoice"] = relationship(back_populates="payments")


class Resume(Base):
    """Structured candidate resume data. Education/experience/skills are
    stored as JSON lists so the number of entries is flexible per candidate."""

    __tablename__ = "resumes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    vertical_id: Mapped[int] = mapped_column(ForeignKey("verticals.id"), index=True)
    lead_id: Mapped[int | None] = mapped_column(
        ForeignKey("leads.id"), nullable=True, index=True
    )

    full_name: Mapped[str] = mapped_column(String(160))
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    location: Mapped[str | None] = mapped_column(String(160), nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Each a list of dicts, e.g. education: [{institution, degree, field,
    # start_year, end_year, score}], experience: [{company, role, location,
    # start_date, end_date, description}], skills: ["Python", "SQL", ...]
    education: Mapped[list] = mapped_column(JSON, default=list)
    experience: Mapped[list] = mapped_column(JSON, default=list)
    skills: Mapped[list] = mapped_column(JSON, default=list)
    certifications: Mapped[list] = mapped_column(JSON, default=list)

    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    lead: Mapped["Lead | None"] = relationship()


class GeneratedResume(Base):
    """Audit trail + re-download history of formatted resume PDFs."""

    __tablename__ = "generated_resumes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    resume_id: Mapped[int] = mapped_column(
        ForeignKey("resumes.id", ondelete="CASCADE"), index=True
    )
    style: Mapped[str] = mapped_column(String(30), default="classic")
    generated_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    storage_path: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ApiKey(Base):
    """A scoped credential for inbound lead ingestion (e.g. Facebook Lead Ads via
    a connector). The plaintext key is shown once at creation; only its SHA-256
    hash is stored. Scoped to one vertical; new leads default to `source`."""

    __tablename__ = "api_keys"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))  # human label, e.g. "FB — Careers"
    key_prefix: Mapped[str] = mapped_column(String(20), index=True)  # shown in UI, e.g. "vk_live_ab12"
    key_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)  # sha256 hex
    vertical_id: Mapped[int] = mapped_column(ForeignKey("verticals.id"), index=True)
    source: Mapped[str] = mapped_column(String(80), default="facebook")  # default lead source tag
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    last_used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    vertical: Mapped["Vertical"] = relationship()
