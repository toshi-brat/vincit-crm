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
class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vertical_id: int
    name: str
    country: str | None = None
    price: str | None = None
    details: str | None = None
    active: bool


class ProductListOut(ProductOut):
    lead_count: int = 0


class ProductCreate(BaseModel):
    vertical_id: int
    name: str
    country: str | None = None
    price: str | None = None
    details: str | None = None


class ProductUpdate(BaseModel):
    name: str | None = None
    country: str | None = None
    price: str | None = None
    details: str | None = None
    active: bool | None = None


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
    follow_up_at: date | None = None
    next_action: str | None = None


class LeadCreate(LeadBase):
    vertical_id: int
    stage_id: int | None = None
    product_id: int | None = None
    assigned_to: int | None = None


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
    created_at: datetime
    updated_at: datetime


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
