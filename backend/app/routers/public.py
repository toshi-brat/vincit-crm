"""Public inbound-lead API. Authenticated by an X-API-Key header (not a user
session), scoped to the key's vertical. Built for Facebook Lead Ads forwarded
through a connector (Zapier / Make / n8n), but works for any external source."""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..deps import require_api_key
from ..db import get_db
from ..models import ApiKey, Lead, Stage
from ..models import utcnow
from ..schemas import PublicLeadIn, PublicLeadOut
from ..services import activity

router = APIRouter(prefix="/public", tags=["public"])

# Collapse duplicate submissions (FB retries, double-clicks) within this window
DEDUP_WINDOW = timedelta(hours=24)


def _first_stage_id(db: Session, vertical_id: int) -> int | None:
    stage = db.scalar(
        select(Stage).where(Stage.vertical_id == vertical_id).order_by(Stage.order)
    )
    return stage.id if stage else None


@router.post("/leads", response_model=PublicLeadOut, status_code=201)
def ingest_lead(
    payload: PublicLeadIn,
    db: Session = Depends(get_db),
    key: ApiKey = Depends(require_api_key),
):
    """Create a lead in the API key's vertical. New leads land in the first
    pipeline stage, unassigned, tagged with the key's source. Idempotent-ish:
    a matching phone/email in the same vertical within 24h returns the existing
    lead instead of creating a duplicate."""
    vertical_id = key.vertical_id
    source = (payload.source or key.source or "facebook").strip()[:80]

    # Dedup: same phone (or email) in this vertical within the window
    since = utcnow() - DEDUP_WINDOW
    match = None
    if payload.phone:
        match = db.scalar(
            select(Lead).where(
                Lead.vertical_id == vertical_id,
                Lead.phone == payload.phone,
                Lead.created_at >= since,
            )
        )
    if not match and payload.email:
        match = db.scalar(
            select(Lead).where(
                Lead.vertical_id == vertical_id,
                Lead.email == payload.email,
                Lead.created_at >= since,
            )
        )
    if match:
        return PublicLeadOut(id=match.id, status="duplicate", vertical=key.vertical.slug)

    stage_id = _first_stage_id(db, vertical_id)
    if stage_id is None:
        # No pipeline configured — surface a clear error rather than a 500
        raise HTTPException(status_code=400, detail="Vertical has no pipeline stages")

    # Fold any extra connector fields into the notes so nothing is lost
    notes = payload.notes or ""
    if payload.custom_fields:
        extra = "\n".join(f"{k}: {v}" for k, v in payload.custom_fields.items())
        notes = (notes + "\n" + extra).strip() if notes else extra

    lead = Lead(
        name=payload.name.strip()[:160],
        phone=payload.phone,
        email=payload.email,
        company=payload.company,
        location=payload.location,
        notes=notes or None,
        source=source,
        age=payload.age,
        experience=payload.experience,
        qualification=payload.qualification,
        profile=payload.profile,
        neet_score=payload.neet_score,
        neet_exam_year=payload.neet_exam_year,
        preferred_countries=payload.preferred_countries,
        budget=payload.budget,
        vertical_id=vertical_id,
        stage_id=stage_id,
    )
    db.add(lead)
    db.flush()
    activity.log(db, lead.id, None, "created", f"Inbound lead via {source} ({key.name})")
    db.commit()
    db.refresh(lead)
    return PublicLeadOut(id=lead.id, status="created", vertical=key.vertical.slug)
