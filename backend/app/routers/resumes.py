from fastapi import APIRouter, Depends, Form, HTTPException
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import require_admin, require_module, user_vertical_ids
from ..models import GeneratedResume, Lead, Resume, User
from ..schemas import (
    GeneratedResumeOut,
    ResumeCreate,
    ResumeListOut,
    ResumeOut,
    ResumeUpdate,
)
from ..services import files
from ..services.resume_pdf import STYLES, render_resume

router = APIRouter(
    prefix="/resumes", tags=["resumes"], dependencies=[Depends(require_module("resumes"))]
)

PDF_MIME = "application/pdf"


def _get_or_404(db: Session, resume_id: int, user: User) -> Resume:
    resume = db.get(Resume, resume_id)
    if not resume or resume.vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=404, detail="Resume not found")
    return resume


@router.get("/styles")
def list_styles():
    return {"styles": list(STYLES.keys())}


@router.get("", response_model=list[ResumeListOut])
def list_resumes(
    vertical_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("resumes")),
):
    if vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    return db.scalars(
        select(Resume)
        .where(Resume.vertical_id == vertical_id)
        .order_by(Resume.updated_at.desc())
    ).all()


@router.get("/{resume_id}", response_model=ResumeOut)
def get_resume(
    resume_id: int, db: Session = Depends(get_db), user: User = Depends(require_module("resumes"))
):
    return _get_or_404(db, resume_id, user)


@router.post("", response_model=ResumeOut, status_code=201)
def create_resume(
    payload: ResumeCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("resumes")),
):
    if payload.vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    if payload.lead_id:
        lead = db.get(Lead, payload.lead_id)
        if not lead or lead.vertical_id != payload.vertical_id:
            raise HTTPException(status_code=400, detail="Lead not found in this vertical")

    resume = Resume(created_by=user.id, **payload.model_dump())
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return resume


@router.patch("/{resume_id}", response_model=ResumeOut)
def update_resume(
    resume_id: int,
    payload: ResumeUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("resumes")),
):
    resume = _get_or_404(db, resume_id, user)
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        if k in ("education", "experience") and v is not None:
            v = [e if isinstance(e, dict) else e.model_dump() for e in v]
        setattr(resume, k, v)
    db.commit()
    db.refresh(resume)
    return resume


@router.delete("/{resume_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_resume(resume_id: int, db: Session = Depends(get_db)):
    resume = db.get(Resume, resume_id)
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    db.delete(resume)
    db.commit()


@router.post("/{resume_id}/generate")
def generate_resume(
    resume_id: int,
    style: str = Form("classic"),
    db: Session = Depends(get_db),
    user: User = Depends(require_module("resumes")),
):
    resume = _get_or_404(db, resume_id, user)
    content = render_resume(resume, style)
    path = files.save_generated_resume(content)

    record = GeneratedResume(
        resume_id=resume.id, style=style, generated_by=user.id, storage_path=path
    )
    db.add(record)
    db.commit()

    safe_name = "".join(c for c in resume.full_name if c.isalnum() or c in " -_").strip() or "resume"
    return Response(
        content=content,
        media_type=PDF_MIME,
        headers={"Content-Disposition": f'attachment; filename="{safe_name} - Resume.pdf"'},
    )


@router.get("/{resume_id}/history", response_model=list[GeneratedResumeOut])
def resume_history(
    resume_id: int, db: Session = Depends(get_db), user: User = Depends(require_module("resumes"))
):
    _get_or_404(db, resume_id, user)
    return db.scalars(
        select(GeneratedResume)
        .where(GeneratedResume.resume_id == resume_id)
        .order_by(GeneratedResume.created_at.desc())
    ).all()


@router.get("/download/{generated_id}")
def redownload(
    generated_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("resumes")),
):
    record = db.get(GeneratedResume, generated_id)
    if not record:
        raise HTTPException(status_code=404, detail="Not found")
    _get_or_404(db, record.resume_id, user)
    with open(record.storage_path, "rb") as f:
        content = f.read()
    return Response(
        content=content,
        media_type=PDF_MIME,
        headers={"Content-Disposition": f'attachment; filename="resume-{generated_id}.pdf"'},
    )
