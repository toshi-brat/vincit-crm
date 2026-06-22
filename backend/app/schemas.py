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


# ---- Users ----
class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: Role = Role.member


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    name: str | None = None
    email: EmailStr | None = None
    role: Role | None = None
    active: bool | None = None
    password: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: Role
    active: bool
    created_at: datetime


# ---- Stages ----
class StageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    order: int
    color: str
    is_won: bool
    is_lost: bool


class StageCreate(BaseModel):
    name: str
    color: str = "#6366f1"
    is_won: bool = False
    is_lost: bool = False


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


class LeadCreate(LeadBase):
    stage_id: int | None = None
    assigned_to: int | None = None


class LeadUpdate(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    company: str | None = None
    source: str | None = None
    notes: str | None = None
    stage_id: int | None = None
    assigned_to: int | None = None


class LeadOut(LeadBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    stage_id: int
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
