from datetime import datetime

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


class UserUpdate(BaseModel):
    name: str | None = None
    email: EmailStr | None = None
    role: Role | None = None
    active: bool | None = None
    password: str | None = None
    vertical_ids: list[int] | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: Role
    active: bool
    created_at: datetime
    verticals: list[VerticalOut] = []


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


# ---- Import ----
class ImportPreviewOut(BaseModel):
    columns: list[str]
    sample: list[dict]
    total_rows: int


class ImportResultOut(BaseModel):
    total_rows: int
    created: int
    skipped_duplicates: int
