from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import require_admin, require_module, user_vertical_ids
from ..models import GeneratedReport, Lead, ReportTemplate, Role, User
from ..schemas import GeneratedReportOut, ReportTemplateOut
from ..services import files
from ..services.reports import AVAILABLE_FIELDS, render_report

router = APIRouter(
    prefix="/reports", tags=["reports"], dependencies=[Depends(require_module("reports"))]
)

DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _visible_lead_or_404(db: Session, lead_id: int, user: User) -> Lead:
    lead = db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    # Owner, admin, or the senior it's escalated to may see it (mirrors leads router)
    if (
        user.role != Role.admin
        and lead.assigned_to != user.id
        and lead.escalated_to_id != user.id
    ):
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead


@router.get("/fields")
def available_fields():
    """Placeholder names admins can use inside an uploaded .docx template."""
    return {"fields": AVAILABLE_FIELDS}


@router.get("/templates", response_model=list[ReportTemplateOut])
def list_templates(
    vertical_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("reports")),
):
    if vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    return db.scalars(
        select(ReportTemplate)
        .where(ReportTemplate.vertical_id == vertical_id)
        .order_by(ReportTemplate.created_at.desc())
    ).all()


@router.post("/templates", response_model=ReportTemplateOut, status_code=201)
async def upload_template(
    vertical_id: int = Form(...),
    name: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    if not file.filename.lower().endswith(".docx"):
        raise HTTPException(status_code=400, detail="Upload a .docx template")
    content = await file.read()
    path = files.save_template(content, file.filename)
    template = ReportTemplate(
        vertical_id=vertical_id,
        name=name,
        filename=file.filename,
        storage_path=path,
        created_by=admin.id,
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


@router.delete("/templates/{template_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_template(template_id: int, db: Session = Depends(get_db)):
    template = db.get(ReportTemplate, template_id)
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(template)
    db.commit()


@router.post("/generate")
def generate_report(
    lead_id: int = Form(...),
    template_id: int = Form(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_module("reports")),
):
    lead = _visible_lead_or_404(db, lead_id, user)
    template = db.get(ReportTemplate, template_id)
    if not template or template.vertical_id != lead.vertical_id:
        raise HTTPException(status_code=400, detail="Template not found for this vertical")

    content = render_report(template.storage_path, lead)
    path = files.save_generated(content)

    record = GeneratedReport(
        lead_id=lead.id, template_id=template.id, generated_by=user.id, storage_path=path
    )
    db.add(record)
    db.commit()

    safe_name = "".join(c for c in lead.name if c.isalnum() or c in " -_").strip() or "report"
    return Response(
        content=content,
        media_type=DOCX_MIME,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name} - {template.name}.docx"'
        },
    )


@router.get("/history", response_model=list[GeneratedReportOut])
def report_history(
    lead_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("reports")),
):
    _visible_lead_or_404(db, lead_id, user)
    return db.scalars(
        select(GeneratedReport)
        .where(GeneratedReport.lead_id == lead_id)
        .order_by(GeneratedReport.created_at.desc())
    ).all()


@router.get("/download/{generated_id}")
def redownload(
    generated_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("reports")),
):
    record = db.get(GeneratedReport, generated_id)
    if not record:
        raise HTTPException(status_code=404, detail="Report not found")
    _visible_lead_or_404(db, record.lead_id, user)
    with open(record.storage_path, "rb") as f:
        content = f.read()
    return Response(
        content=content,
        media_type=DOCX_MIME,
        headers={"Content-Disposition": f'attachment; filename="report-{generated_id}.docx"'},
    )
