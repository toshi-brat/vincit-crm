import json

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import require_admin, user_vertical_ids
from ..models import ImportBatch, Lead, Stage, User
from ..schemas import ImportPreviewOut, ImportResultOut
from ..services import excel

router = APIRouter(prefix="/import", tags=["import"])

ALLOWED = (".xlsx", ".xls")


def _check_ext(filename: str | None):
    if not filename or not filename.lower().endswith(ALLOWED):
        raise HTTPException(status_code=400, detail="Upload an .xlsx or .xls file")


@router.post("/preview", response_model=ImportPreviewOut)
async def preview(
    file: UploadFile = File(...),
    _: User = Depends(require_admin),
):
    _check_ext(file.filename)
    content = await file.read()
    try:
        return excel.preview(content)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Could not read file: {e}")


@router.post("/commit", response_model=ImportResultOut)
async def commit(
    file: UploadFile = File(...),
    mapping: str = Form(..., description="JSON {lead_field: column_name}"),
    vertical_id: int = Form(..., description="Target vertical (business line)"),
    source: str | None = Form(None),
    assigned_to: int | None = Form(None),
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    _check_ext(file.filename)
    if vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    content = await file.read()
    try:
        mapping_dict = json.loads(mapping)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="mapping must be valid JSON")

    try:
        rows = excel.map_rows(content, mapping_dict)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Could not parse rows: {e}")

    default_stage = db.scalar(
        select(Stage).where(Stage.vertical_id == vertical_id).order_by(Stage.order)
    )
    if not default_stage:
        raise HTTPException(
            status_code=400, detail="No pipeline stages configured for this vertical"
        )

    # Existing keys for dedupe — scoped to the target vertical so the same person
    # can legitimately exist in both MBBS and Careers.
    existing_emails = {
        e.lower()
        for (e,) in db.execute(
            select(Lead.email).where(
                Lead.email.isnot(None), Lead.vertical_id == vertical_id
            )
        )
    }
    existing_phones = {
        p
        for (p,) in db.execute(
            select(Lead.phone).where(
                Lead.phone.isnot(None), Lead.vertical_id == vertical_id
            )
        )
    }
    seen_emails: set[str] = set()
    seen_phones: set[str] = set()

    created = 0
    skipped = 0
    for row in rows:
        email = (row.get("email") or "").lower() or None
        phone = row.get("phone") or None
        is_dup = (
            (email and (email in existing_emails or email in seen_emails))
            or (phone and (phone in existing_phones or phone in seen_phones))
        )
        if is_dup:
            skipped += 1
            continue
        if email:
            seen_emails.add(email)
        if phone:
            seen_phones.add(phone)

        def parse_int(val):
            try:
                if val:
                    return int(float(val))
            except (ValueError, TypeError):
                pass
            return None

        lead = Lead(
            name=row.get("name"),
            email=row.get("email"),
            phone=row.get("phone"),
            company=row.get("company"),
            source=row.get("source") or source,
            notes=row.get("notes"),
            location=row.get("location"),
            neet_score=parse_int(row.get("neet_score")),
            neet_exam_year=parse_int(row.get("neet_exam_year")),
            preferred_countries=row.get("preferred_countries"),
            alt_phone=row.get("alt_phone"),
            budget=row.get("budget"),
            age=row.get("age"),
            experience=row.get("experience"),
            qualification=row.get("qualification"),
            profile=row.get("profile"),
            vertical_id=vertical_id,
            stage_id=default_stage.id,
            assigned_to=assigned_to,
        )
        db.add(lead)
        created += 1

    batch = ImportBatch(
        filename=file.filename,
        uploaded_by=user.id,
        row_count=len(rows),
        created_count=created,
        skipped_count=skipped,
    )
    db.add(batch)
    db.commit()

    return ImportResultOut(
        total_rows=len(rows), created=created, skipped_duplicates=skipped
    )
