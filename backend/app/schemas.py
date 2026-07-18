from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr

from .models import Role


# ---- Auth ----
class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ---- Verticals ----
class VerticalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    color: str
    order: int


class VerticalCreate(BaseModel):
    name: str
    slug: str
    color: str = "#6366f1"


class VerticalUpdate(BaseModel):
    name: str | None = None
    color: str | None = None
    order: int | None = None


# ---- Modules ----
class ModuleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    order: int


class ModuleUpdate(BaseModel):
    name: str | None = None
    order: int | None = None


# ---- Products ----
# Fee-breakdown fields shared across Out/Create/Update (all optional).
class ProductFees(BaseModel):
    city: str | None = None
    fee_currency: str = "USD"
    tuition_fee: int | None = None      # per year
    mess_fee: int | None = None         # per year
    hostel_fee: int | None = None       # per year
    otc_fee: int | None = None          # one-time
    counselling_fee: int | None = None  # one-time
    trc_fee: int | None = None          # one-time
    fmge_exam_fee: int | None = None    # per year
    recognised_by: str | None = None
    tagline: str | None = None
    highlights: str | None = None       # one bullet per line


class ProductOut(ProductFees):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vertical_id: int
    name: str
    country: str | None = None
    price: str | None = None
    details: str | None = None
    active: bool
    kind: str = "abroad_university"
    budget_min_lakh: int | None = None
    budget_max_lakh: int | None = None
    duration_months: int | None = None
    medium: str | None = None
    fmge_pass_rate: str | None = None
    nmc_recognized: bool = True
    wdoms_listed: bool = True
    logo_path: str | None = None
    photo_path: str | None = None


class ProductListOut(ProductOut):
    lead_count: int = 0


class ProductCreate(ProductFees):
    vertical_id: int
    name: str
    country: str | None = None
    price: str | None = None
    details: str | None = None
    kind: str = "abroad_university"
    budget_min_lakh: int | None = None
    budget_max_lakh: int | None = None
    duration_months: int | None = None
    medium: str | None = None
    fmge_pass_rate: str | None = None
    nmc_recognized: bool = True
    wdoms_listed: bool = True


class ProductUpdate(BaseModel):
    name: str | None = None
    country: str | None = None
    price: str | None = None
    details: str | None = None
    active: bool | None = None
    kind: str | None = None
    budget_min_lakh: int | None = None
    budget_max_lakh: int | None = None
    duration_months: int | None = None
    medium: str | None = None
    fmge_pass_rate: str | None = None
    nmc_recognized: bool | None = None
    wdoms_listed: bool | None = None
    # Fee-breakdown (all optional, patch-style)
    city: str | None = None
    fee_currency: str | None = None
    tuition_fee: int | None = None
    mess_fee: int | None = None
    hostel_fee: int | None = None
    otc_fee: int | None = None
    counselling_fee: int | None = None
    trc_fee: int | None = None
    fmge_exam_fee: int | None = None
    recognised_by: str | None = None
    tagline: str | None = None
    highlights: str | None = None


# ---- Counselling screener ----
class CutoffOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    college_name: str
    college_type: str
    state: str | None = None
    quota: str
    category: str
    round: str
    year: int
    closing_rank: int | None = None
    closing_score: int | None = None
    annual_fee: str | None = None
    seats: int | None = None
    source_url: str | None = None
    source_note: str | None = None


class CutoffCreate(BaseModel):
    college_name: str
    college_type: str
    state: str | None = None
    quota: str
    category: str
    round: str
    year: int
    closing_rank: int | None = None
    closing_score: int | None = None
    annual_fee: str | None = None
    seats: int | None = None
    source_url: str | None = None
    source_note: str | None = None


class CutoffImportResult(BaseModel):
    total_rows: int
    created: int
    skipped_invalid: int


class RoundPlaybookOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    round_key: str
    round_label: str
    typical_window: str | None = None
    what_happens: str
    what_changes_template: str
    order_index: int


class RoundPlaybookUpdate(BaseModel):
    round_label: str | None = None
    typical_window: str | None = None
    what_happens: str | None = None
    what_changes_template: str | None = None
    order_index: int | None = None


class ScreenRequest(BaseModel):
    score: int | None = None
    air: int | None = None  # All India Rank — the primary match key once results are out
    neet_year: int = 2025  # which NEET cycle the score belongs to (marks→rank anchors differ)
    category: str = "General"
    home_state: str | None = None
    budget_lakh: int | None = None  # optional — omit to see all budget bands
    preference: str = "both"  # india_only | abroad_only | both
    country_preference: list[str] = []


class ScreenIndiaGovtRow(BaseModel):
    college_name: str
    college_type: str
    state: str | None = None
    quota: str
    round_tag: str
    is_specific_college: bool = True
    closing_rank: int | None = None
    closing_score: int | None = None
    year: int
    annual_fee: str | None = None
    source_url: str | None = None
    source_note: str | None = None


class ScreenIndiaPrivateRow(BaseModel):
    college_name: str
    annual_fee: str | None = None
    details: str | None = None


class ScreenGuidanceRound(BaseModel):
    round_key: str
    round_label: str
    typical_window: str | None = None
    what_happens: str
    what_changes: str


class ScreenGuidance(BaseModel):
    band: str  # comfortable | borderline | unlikely
    rounds: list[ScreenGuidanceRound] = []


class EligibilityCheck(BaseModel):
    key: str
    label: str
    status: str  # pass | fail | unknown | verify


class ScreenAbroadRow(BaseModel):
    product_id: int
    name: str
    country: str | None = None
    price: str | None = None
    budget_min_lakh: int | None = None
    budget_max_lakh: int | None = None
    duration_months: int | None = None
    medium: str | None = None
    fmge_pass_rate: str | None = None
    eligibility: str  # meets | does_not_meet | verify_further
    eligibility_checks: list[EligibilityCheck] = []


class ScoreEstimate(BaseModel):
    """Marks→AIR estimate: shows the two published anchors the score sits between,
    so the counsellor can see the working (mirrors the public rank predictor)."""
    score: int
    neet_year: int
    estimated_air: int
    anchor_low_marks: int   # nearest anchor at/below the score
    anchor_low_air: int
    anchor_high_marks: int  # nearest anchor at/above the score
    anchor_high_air: int
    out_of_range: bool = False  # score fell outside the anchor table (clamped)


class CutoffTrendRow(BaseModel):
    year: int
    closing_rank: int
    closing_score: int


class TalkTrackItem(BaseModel):
    q: str  # the question/objection as the client would voice it
    a: str  # what the counsellor should say, tailored to this student


class IndiaOutlook(BaseModel):
    verdict: str  # govt_realistic | borderline | state_quota_play | semi_govt_play | abroad_plan_b
    verdict_label: str
    category: str
    basis: str  # air | score_est (marks converted to est. rank) | score
    rank_margin: int | None = None  # + inside / - outside latest AIQ category closing
    aiq_trend: list[CutoffTrendRow] = []  # 3-year last-govt-seat closing for their category
    state_trend: list[CutoffTrendRow] = []  # home state AIQ closing (General), if known
    state_trend_note: str | None = None
    talk_track: list[TalkTrackItem] = []


class ScreenResponse(BaseModel):
    india_govt: list[ScreenIndiaGovtRow] = []
    india_govt_data_available: bool = False
    india_private: list[ScreenIndiaPrivateRow] = []
    india_guidance: ScreenGuidance | None = None
    india_outlook: IndiaOutlook | None = None
    abroad: list[ScreenAbroadRow] = []
    talking_points: list[str] = []
    score_estimate: ScoreEstimate | None = None  # present when matched via a marks→rank estimate


class BrochureRequest(BaseModel):
    product_ids: list[int]
    student_name: str | None = None
    phone: str | None = None
    lead_id: int | None = None


class ScreenReportRequest(ScreenRequest):
    student_name: str | None = None


# ---- Users ----
class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: Role = Role.member


class UserCreate(UserBase):
    password: str
    vertical_ids: list[int] = []
    module_ids: list[int] = []


class UserUpdate(BaseModel):
    name: str | None = None
    email: EmailStr | None = None
    role: Role | None = None
    active: bool | None = None
    password: str | None = None
    vertical_ids: list[int] | None = None
    module_ids: list[int] | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: Role
    active: bool
    created_at: datetime
    verticals: list[VerticalOut] = []
    modules: list[ModuleOut] = []


# ---- Stages ----
class StageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    order: int
    color: str
    is_won: bool
    is_lost: bool
    vertical_id: int


class StageCreate(BaseModel):
    name: str
    color: str = "#6366f1"
    is_won: bool = False
    is_lost: bool = False
    vertical_id: int


class StageUpdate(BaseModel):
    name: str | None = None
    color: str | None = None
    is_won: bool | None = None
    is_lost: bool | None = None


class StageReorder(BaseModel):
    order: list[int]  # stage ids in desired order


class AssigneeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class ActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action: str
    detail: str | None
    created_at: datetime
    user: AssigneeOut | None = None


# ---- Daily report ----
class LoginEntry(BaseModel):
    at: datetime
    ip_address: str | None = None


class DailyMemberSummary(BaseModel):
    id: int
    name: str
    logins: list[LoginEntry] = []
    login_count: int = 0
    first_login: datetime | None = None
    last_login: datetime | None = None
    leads_created: int = 0
    stage_changes: int = 0
    comments_added: int = 0
    leads_assigned: int = 0
    follow_ups_set: int = 0
    leads_touched: int = 0
    total_actions: int = 0


class DailyReportOut(BaseModel):
    date: str
    members: list[DailyMemberSummary]


class DailyTimelineItem(BaseModel):
    type: str  # activity | comment | login
    at: datetime
    lead_id: int | None = None
    lead_name: str | None = None
    action: str | None = None
    detail: str | None = None


# ---- Comments ----
class CommentCreate(BaseModel):
    body: str


class CommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    body: str
    created_at: datetime
    user: AssigneeOut | None = None


# ---- Leads ----
class LeadBase(BaseModel):
    name: str
    email: str | None = None
    phone: str | None = None
    company: str | None = None
    source: str | None = None
    notes: str | None = None
    location: str | None = None
    neet_score: int | None = None
    neet_exam_year: int | None = None
    preferred_countries: str | None = None
    alt_phone: str | None = None
    budget: str | None = None
    age: str | None = None
    experience: str | None = None
    qualification: str | None = None
    profile: str | None = None
    follow_up_at: date | None = None
    next_action: str | None = None


class LeadCreate(LeadBase):
    vertical_id: int
    stage_id: int | None = None
    product_id: int | None = None
    assigned_to: int | None = None


class PublicLeadIn(BaseModel):
    """Inbound lead from an external source (Facebook Lead Ads via a connector,
    website form, etc.). Only `name` is required; unknown keys are ignored, and
    any `custom_fields` map is folded into the lead notes for the counsellor."""

    model_config = ConfigDict(extra="ignore")

    name: str
    phone: str | None = None
    email: str | None = None
    company: str | None = None
    location: str | None = None
    notes: str | None = None
    source: str | None = None  # overrides the API key's default source when given
    # Careers-vertical fields
    age: str | None = None
    experience: str | None = None
    qualification: str | None = None
    profile: str | None = None
    # MBBS-vertical fields (accepted so one endpoint serves any vertical)
    neet_score: int | None = None
    neet_exam_year: int | None = None
    preferred_countries: str | None = None
    budget: str | None = None
    custom_fields: dict[str, str] | None = None


class PublicLeadOut(BaseModel):
    id: int
    status: str  # "created" | "duplicate"
    vertical: str


class LeadUpdate(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    company: str | None = None
    source: str | None = None
    notes: str | None = None
    location: str | None = None
    neet_score: int | None = None
    neet_exam_year: int | None = None
    preferred_countries: str | None = None
    alt_phone: str | None = None
    budget: str | None = None
    age: str | None = None
    experience: str | None = None
    qualification: str | None = None
    profile: str | None = None
    follow_up_at: date | None = None
    next_action: str | None = None
    stage_id: int | None = None
    product_id: int | None = None
    assigned_to: int | None = None


class LeadOut(LeadBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vertical_id: int
    stage_id: int
    product_id: int | None = None
    product: ProductOut | None = None
    assigned_to: int | None
    assignee: AssigneeOut | None = None
    # Senior escalation
    escalated_to_id: int | None = None
    escalated_to: AssigneeOut | None = None
    escalated_by: AssigneeOut | None = None
    escalated_at: datetime | None = None
    escalation_note: str | None = None
    escalation_status: str | None = None
    created_at: datetime
    updated_at: datetime


class EscalateRequest(BaseModel):
    to_user_id: int
    note: str | None = None


class ResolveEscalationRequest(BaseModel):
    stage_id: int | None = None


# ---- Notifications ----
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    lead_id: int | None
    lead_vertical_id: int | None = None
    type: str
    title: str
    body: str | None
    read_at: datetime | None
    created_at: datetime


class NotificationSummary(BaseModel):
    unread: int
    overdue: int
    due_today: int


# ---- Reports ----
class ReportTemplateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vertical_id: int
    name: str
    filename: str
    created_at: datetime


class GeneratedReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    lead_id: int
    template_id: int
    created_at: datetime


# ---- Invoices ----
class InvoiceLineIn(BaseModel):
    description: str
    quantity: float = 1
    unit_price: float = 0


class InvoiceLineOut(BaseModel):
    id: int
    description: str
    quantity: float
    unit_price: float
    amount: float


class PaymentCreate(BaseModel):
    amount: float
    paid_on: date
    method: str = "bank"
    reference: str | None = None
    notes: str | None = None


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    amount: float
    paid_on: date
    method: str
    reference: str | None
    notes: str | None
    created_at: datetime


class InvoiceCreate(BaseModel):
    vertical_id: int
    lead_id: int | None = None
    client_name: str | None = None
    client_email: str | None = None
    client_phone: str | None = None
    client_address: str | None = None
    issue_date: date | None = None
    due_date: date | None = None
    currency: str = "INR"
    tax_percent: float = 0
    notes: str | None = None
    lines: list[InvoiceLineIn] = []


class InvoiceUpdate(BaseModel):
    client_name: str | None = None
    client_email: str | None = None
    client_phone: str | None = None
    client_address: str | None = None
    due_date: date | None = None
    currency: str | None = None
    tax_percent: float | None = None
    notes: str | None = None
    status: str | None = None
    lines: list[InvoiceLineIn] | None = None


class InvoiceListOut(BaseModel):
    id: int
    number: str
    client_name: str
    issue_date: date
    due_date: date | None
    status: str
    currency: str
    total: float
    balance_due: float


class InvoiceOut(BaseModel):
    id: int
    vertical_id: int
    lead_id: int | None
    number: str
    client_name: str
    client_email: str | None
    client_phone: str | None
    client_address: str | None
    issue_date: date
    due_date: date | None
    currency: str
    tax_percent: float
    notes: str | None
    status: str
    subtotal: float
    tax_amount: float
    total: float
    paid_total: float
    balance_due: float
    lines: list[InvoiceLineOut]
    payments: list[PaymentOut]
    created_at: datetime
    updated_at: datetime


# ---- Resumes ----
class EducationEntry(BaseModel):
    institution: str = ""
    degree: str = ""
    field: str = ""
    start_year: str = ""
    end_year: str = ""
    score: str = ""


class ExperienceEntry(BaseModel):
    company: str = ""
    role: str = ""
    location: str = ""
    start_date: str = ""
    end_date: str = ""
    description: str = ""


class ResumeCreate(BaseModel):
    vertical_id: int
    lead_id: int | None = None
    full_name: str
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    summary: str | None = None
    education: list[EducationEntry] = []
    experience: list[ExperienceEntry] = []
    skills: list[str] = []
    certifications: list[str] = []


class ResumeUpdate(BaseModel):
    full_name: str | None = None
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    summary: str | None = None
    education: list[EducationEntry] | None = None
    experience: list[ExperienceEntry] | None = None
    skills: list[str] | None = None
    certifications: list[str] | None = None


class ResumeListOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str | None
    phone: str | None
    updated_at: datetime


class ResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vertical_id: int
    lead_id: int | None
    full_name: str
    email: str | None
    phone: str | None
    location: str | None
    summary: str | None
    education: list[dict]
    experience: list[dict]
    skills: list[str]
    certifications: list[str]
    created_at: datetime
    updated_at: datetime


class GeneratedResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    resume_id: int
    style: str
    created_at: datetime


# ---- Import ----
class ImportPreviewOut(BaseModel):
    columns: list[str]
    sample: list[dict]
    total_rows: int


class ImportResultOut(BaseModel):
    total_rows: int
    created: int
    skipped_duplicates: int
