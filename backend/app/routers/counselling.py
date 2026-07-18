import re
from io import BytesIO

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user, require_admin, require_vertical
from ..models import CounsellingRound, IndiaCollegeCutoff, Lead, Product, User, Vertical
from ..schemas import (
    BrochureRequest,
    CutoffCreate,
    CutoffImportResult,
    CutoffOut,
    CutoffTrendRow,
    IndiaOutlook,
    RoundPlaybookOut,
    RoundPlaybookUpdate,
    ScoreEstimate,
    ScreenAbroadRow,
    ScreenGuidance,
    ScreenGuidanceRound,
    ScreenIndiaGovtRow,
    ScreenIndiaPrivateRow,
    ScreenReportRequest,
    ScreenRequest,
    ScreenResponse,
    TalkTrackItem,
)
from ..services import activity
from ..services.brochure_pdf import render_brochure
from ..services.screener_pdf import render_screen_report

router = APIRouter(prefix="/counselling", tags=["counselling"])

ROUND_ORDER = ["round1", "round2", "round3", "stray", "special_stray"]
CUTOFF_REQUIRED_COLS = {"college_name", "college_type", "quota", "category", "round", "year"}


def _norm_state(s: str | None) -> str | None:
    """Collapse cosmetic state-name variants (e.g. 'Delhi' vs 'Delhi (NCT)') so
    lookups aren't broken by inconsistent imports."""
    if not s:
        return None
    return re.sub(r"\s*\(.*?\)\s*", "", s).strip().lower()


# Generic words that don't help tell two colleges apart — dropped before comparing.
_NAME_STOPWORDS = {
    "medical", "college", "hospital", "institute", "inst", "of", "and", "the",
    "sciences", "science", "medicine", "med", "govt", "government", "for",
    "research", "centre", "center", "care", "health", "road", "nagar", "post",
    "dist", "district", "campus", "new", "dr", "prof", "smt", "shri",
}


def _name_tokens(s: str | None) -> set[str]:
    """Distinctive lowercase word tokens of a college name (stopwords/digits dropped)."""
    words = re.findall(r"[a-z]+", str(s or "").lower())
    return {w for w in words if w not in _NAME_STOPWORDS and len(w) > 1}


def _same_college(a: ScreenIndiaGovtRow, b: ScreenIndiaGovtRow) -> bool:
    """Two rows are the same institution if their distinctive tokens overlap heavily
    (Jaccard ≥ 0.6). Catches the same college stored under different name strings
    across imports (e.g. 'AIIMS Jammu, Vijaypur…' vs 'AIIMS, Vijaypur (Jammu)')."""
    ta, tb = _name_tokens(a.college_name), _name_tokens(b.college_name)
    if not ta or not tb:
        return False
    inter = len(ta & tb)
    return inter / len(ta | tb) >= 0.6


def _dedupe_govt(rows: list[ScreenIndiaGovtRow]) -> list[ScreenIndiaGovtRow]:
    """Collapse to one row per college. The same seat can appear several times —
    different name strings across imports, and sometimes a slightly different closing
    rank per source sheet. Within a quota, merge rows for the same institution and
    keep the best (lowest closing rank); ties keep the more descriptive name."""
    kept: list[ScreenIndiaGovtRow] = []
    for r in rows:
        merged = False
        for i, k in enumerate(kept):
            if r.quota != k.quota or not _same_college(r, k):
                continue
            r_rank = r.closing_rank if r.closing_rank is not None else 10**9
            k_rank = k.closing_rank if k.closing_rank is not None else 10**9
            better = r_rank < k_rank or (
                r_rank == k_rank and len(r.college_name or "") > len(k.college_name or "")
            )
            if better:
                kept[i] = r
            merged = True
            break
        if not merged:
            kept.append(r)
    return kept

# ---- Verified reference tables (Vincit EduPath internal training database) ----
# AIQ final closing (last govt MBBS seat in India) per category, 2023–2025.
AIQ_CATEGORY_TRENDS: dict[str, list[dict]] = {
    "General": [
        {"year": 2025, "closing_rank": 27360, "closing_score": 525},
        {"year": 2024, "closing_rank": 24842, "closing_score": 652},
        {"year": 2023, "closing_rank": 22663, "closing_score": 611},
    ],
    "OBC": [
        {"year": 2025, "closing_rank": 27421, "closing_score": 525},
        {"year": 2024, "closing_rank": 24982, "closing_score": 652},
        {"year": 2023, "closing_rank": 22784, "closing_score": 611},
    ],
    "EWS": [
        {"year": 2025, "closing_rank": 30921, "closing_score": 521},
        {"year": 2024, "closing_rank": 28702, "closing_score": 647},
        {"year": 2023, "closing_rank": 24659, "closing_score": 608},
    ],
    "SC": [
        {"year": 2025, "closing_rank": 139123, "closing_score": 439},
        {"year": 2024, "closing_rank": 133872, "closing_score": 553},
        {"year": 2023, "closing_rank": 123215, "closing_score": 486},
    ],
    "ST": [
        {"year": 2025, "closing_rank": 164804, "closing_score": 425},
        {"year": 2024, "closing_rank": 166849, "closing_score": 527},
        {"year": 2023, "closing_rank": 159636, "closing_score": 453},
    ],
}

# State-wise AIQ closing in that state's govt colleges (General category), 2023–2025.
STATE_AIQ_TRENDS: dict[str, list[dict]] = {
    "Andaman & Nicobar": [
        {"year": 2025, "closing_rank": 24933, "closing_score": 529},
        {"year": 2024, "closing_rank": 25229, "closing_score": 651},
        {"year": 2023, "closing_rank": 23535, "closing_score": 610},
    ],
    "Andhra Pradesh": [
        {"year": 2025, "closing_rank": 25334, "closing_score": 528},
        {"year": 2024, "closing_rank": 25004, "closing_score": 652},
    ],
    "Chandigarh": [
        {"year": 2025, "closing_rank": 690, "closing_score": 614},
        {"year": 2024, "closing_rank": 778, "closing_score": 705},
        {"year": 2023, "closing_rank": 607, "closing_score": 691},
    ],
    "Chhattisgarh": [
        {"year": 2025, "closing_rank": 26284, "closing_score": 527},
        {"year": 2024, "closing_rank": 24628, "closing_score": 652},
        {"year": 2023, "closing_rank": 23389, "closing_score": 610},
    ],
    "Delhi": [
        {"year": 2025, "closing_rank": 3086, "closing_score": 583},
        {"year": 2024, "closing_rank": 6924, "closing_score": 680},
        {"year": 2023, "closing_rank": 1427, "closing_score": 681},
    ],
    "Himachal Pradesh": [
        {"year": 2025, "closing_rank": 25290, "closing_score": 528},
        {"year": 2024, "closing_rank": 15425, "closing_score": 665},
        {"year": 2023, "closing_rank": 22268, "closing_score": 612},
    ],
    "Karnataka": [
        {"year": 2025, "closing_rank": 27224, "closing_score": 526},
        {"year": 2024, "closing_rank": 25076, "closing_score": 652},
        {"year": 2023, "closing_rank": 23386, "closing_score": 610},
    ],
    "Kerala": [
        {"year": 2025, "closing_rank": 26117, "closing_score": 527},
        {"year": 2024, "closing_rank": 23609, "closing_score": 654},
        {"year": 2023, "closing_rank": 23567, "closing_score": 610},
    ],
    "West Bengal": [
        {"year": 2025, "closing_rank": 27296, "closing_score": 525},
        {"year": 2024, "closing_rank": 25123, "closing_score": 652},
        {"year": 2023, "closing_rank": 23398, "closing_score": 610},
    ],
}

# Published NEET marks→All-India-Rank (CRL) anchors from official NTA results,
# per exam year. Paper difficulty differs year to year, so anchors are year-specific.
# Source: vincitedupath.com/mbbs-in-india/neet-rank-predictor. (marks, air), marks desc.
NEET_RANK_ANCHORS: dict[int, list[tuple[int, int]]] = {
    2025: [
        (686, 1), (662, 33), (650, 75), (625, 158), (607, 1022), (600, 1386),
        (582, 3200), (563, 7497), (543, 15000), (520, 31450), (481, 76510),
        (459, 107944), (405, 199000), (342, 335000),
    ],
    2024: [
        (720, 1), (715, 177), (705, 542), (700, 2250), (690, 4406), (685, 6232),
        (675, 11600), (665, 17800), (656, 25500), (650, 29000), (638, 40116),
        (630, 47810), (592, 90400), (550, 144000), (500, 209000), (451, 285550),
    ],
}


def estimate_air_from_score(score: int, year: int) -> tuple[int, tuple[int, int], tuple[int, int]] | None:
    """Convert a NEET score to an estimated AIR by linear interpolation between the
    two nearest published anchors. Returns (estimated_air, low_anchor, high_anchor)
    where low = anchor at/below the score, high = anchor at/above it. Clamps to the
    table ends when out of range (caller flags this). None if no anchors for the year."""
    anchors = NEET_RANK_ANCHORS.get(year)
    if not anchors:
        return None
    # anchors are marks-descending; find the bracket [hi_marks >= score >= lo_marks]
    hi = anchors[0]   # highest marks / best rank
    lo = anchors[-1]  # lowest marks / worst rank
    if score >= hi[0]:
        return hi[1], hi, hi
    if score <= lo[0]:
        return lo[1], lo, lo
    for i in range(len(anchors) - 1):
        upper = anchors[i]      # higher marks, lower AIR
        lower = anchors[i + 1]  # lower marks, higher AIR
        if lower[0] <= score <= upper[0]:
            span = upper[0] - lower[0]
            frac = (upper[0] - score) / span if span else 0.0  # 0 at upper, 1 at lower
            air = round(upper[1] + frac * (lower[1] - upper[1]))
            # low anchor = at/below score (lower marks), high anchor = at/above (higher marks)
            return air, lower, upper
    return None


VERDICT_LABELS = {
    "govt_realistic": "Government seat realistic — lead with India govt options",
    "borderline": "Borderline — later rounds / state quota could still land a govt seat",
    "state_quota_play": "AIQ out of reach — home-state 85% quota is the main play",
    "semi_govt_play": "Target state Trust/Society (semi-govt) colleges via state quota",
    "abroad_plan_b": "India govt out of range — position private (if budget) or NMC-compliant abroad as Plan B",
}


# ---- Cutoff data (admin) --------------------------------------------------
@router.get("/cutoffs", response_model=list[CutoffOut])
def list_cutoffs(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
    category: str | None = None,
    quota: str | None = None,
    state: str | None = None,
    year: int | None = None,
):
    stmt = select(IndiaCollegeCutoff).order_by(
        IndiaCollegeCutoff.year.desc(), IndiaCollegeCutoff.college_name
    )
    if category:
        stmt = stmt.where(IndiaCollegeCutoff.category == category)
    if quota:
        stmt = stmt.where(IndiaCollegeCutoff.quota == quota)
    if state:
        stmt = stmt.where(IndiaCollegeCutoff.state == state)
    if year:
        stmt = stmt.where(IndiaCollegeCutoff.year == year)
    return db.scalars(stmt.limit(2000)).all()


@router.post("/cutoffs", response_model=CutoffOut, status_code=201)
def create_cutoff(
    payload: CutoffCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    row = IndiaCollegeCutoff(**payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/cutoffs/{cutoff_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_cutoff(cutoff_id: int, db: Session = Depends(get_db)):
    row = db.get(IndiaCollegeCutoff, cutoff_id)
    if not row:
        raise HTTPException(status_code=404, detail="Cutoff row not found")
    db.delete(row)
    db.commit()


@router.post("/cutoffs/import", response_model=CutoffImportResult)
async def import_cutoffs(
    file: UploadFile = File(...), db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    """CSV import of verified closing-rank rows. Required columns: college_name,
    college_type, quota, category, round, year. Optional: state, closing_rank,
    closing_score, annual_fee, seats, source_url, source_note."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload a .csv file")
    content = await file.read()
    try:
        df = pd.read_csv(BytesIO(content), dtype=str)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Could not read CSV: {e}")
    df.columns = [str(c).strip() for c in df.columns]
    missing = CUTOFF_REQUIRED_COLS - set(df.columns)
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing required columns: {sorted(missing)}")

    def clean_int(v):
        try:
            if v is not None and str(v).strip() and not pd.isna(v):
                return int(float(v))
        except (ValueError, TypeError):
            pass
        return None

    def clean_str(v):
        if v is None or (isinstance(v, float) and pd.isna(v)):
            return None
        s = str(v).strip()
        return s or None

    created = 0
    skipped = 0
    for _, r in df.iterrows():
        if not clean_str(r.get("college_name")) or not clean_str(r.get("college_type")):
            skipped += 1
            continue
        year = clean_int(r.get("year"))
        if not year:
            skipped += 1
            continue
        db.add(
            IndiaCollegeCutoff(
                college_name=clean_str(r.get("college_name")),
                college_type=clean_str(r.get("college_type")),
                state=clean_str(r.get("state")),
                quota=clean_str(r.get("quota")) or "AIQ",
                category=clean_str(r.get("category")) or "General",
                round=clean_str(r.get("round")) or "round1",
                year=year,
                closing_rank=clean_int(r.get("closing_rank")),
                closing_score=clean_int(r.get("closing_score")),
                annual_fee=clean_str(r.get("annual_fee")),
                seats=clean_int(r.get("seats")),
                source_url=clean_str(r.get("source_url")),
                source_note=clean_str(r.get("source_note")),
            )
        )
        created += 1
    db.commit()
    return CutoffImportResult(total_rows=len(df), created=created, skipped_invalid=skipped)


# ---- Rounds playbook (admin-editable, publicly readable to logged-in users) ----
@router.get("/rounds-playbook", response_model=list[RoundPlaybookOut])
def list_rounds_playbook(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.scalars(
        select(CounsellingRound).order_by(CounsellingRound.order_index)
    ).all()


@router.put(
    "/rounds-playbook/{round_key}",
    response_model=RoundPlaybookOut,
    dependencies=[Depends(require_admin)],
)
def update_round_playbook(round_key: str, payload: RoundPlaybookUpdate, db: Session = Depends(get_db)):
    row = db.scalar(select(CounsellingRound).where(CounsellingRound.round_key == round_key))
    if not row:
        raise HTTPException(status_code=404, detail="Round not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(row, k, v)
    db.commit()
    db.refresh(row)
    return row


# ---- Custom student brochure (PDF) ----------------------------------------
@router.post("/brochure")
def build_brochure(
    payload: BrochureRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    vertical_id: int = Depends(require_vertical),
):
    """Generate a branded comparison brochure PDF for a hand-picked set of
    catalogue colleges. Products must belong to the active vertical."""
    if not payload.product_ids:
        raise HTTPException(status_code=400, detail="Select at least one college")
    if len(payload.product_ids) > 8:
        raise HTTPException(status_code=400, detail="Pick up to 8 colleges per brochure")

    # Preserve the order the counsellor selected them in
    products_by_id = {
        p.id: p
        for p in db.scalars(
            select(Product).where(
                Product.id.in_(payload.product_ids),
                Product.vertical_id == vertical_id,
            )
        ).all()
    }
    products = [products_by_id[pid] for pid in payload.product_ids if pid in products_by_id]
    if not products:
        raise HTTPException(status_code=404, detail="No matching colleges found")

    pdf = render_brochure(
        products,
        student_name=payload.student_name,
        counsellor_name=user.name,
        phone=payload.phone,
    )

    # If tied to a lead, record it on the timeline
    if payload.lead_id:
        lead = db.get(Lead, payload.lead_id)
        if lead and lead.vertical_id == vertical_id:
            names = ", ".join(p.name for p in products)
            activity.log(db, lead.id, user.id, "brochure", f"Brochure generated: {names}")
            db.commit()

    student = (payload.student_name or "student").strip().replace(" ", "_")
    filename = f"MBBS_Brochure_{student}.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ---- India outlook (verdict + counsellor talk-track) ----------------------
def _india_outlook(
    payload: ScreenRequest,
    category: str,
    air: int | None = None,
    air_is_estimate: bool = False,
) -> IndiaOutlook | None:
    """`air` is the effective rank to reason from — either the real AIR entered, or
    an estimate converted from the NEET score (air_is_estimate=True). Falls back to
    raw score-band logic only when no rank is available at all."""
    trend = AIQ_CATEGORY_TRENDS.get(category)
    if not trend:
        return None
    latest = trend[0]
    if air is None:
        air = payload.air
    score = payload.score

    # Verdict — AIR-first (precise), score fallback (noisier, flagged in the script)
    basis = "air" if air is not None and not air_is_estimate else ("score_est" if air is not None else "score")
    rank_margin = None
    if air is not None:
        rank_margin = latest["closing_rank"] - air
        if air <= latest["closing_rank"]:
            verdict = "govt_realistic"
        elif air <= int(latest["closing_rank"] * 1.25):
            # Cutoffs have relaxed ~8–12% YoY (27,360 ← 24,842 ← 22,663); within
            # 25% of last close, later rounds + state quota keep a real chance alive.
            verdict = "borderline"
        elif air <= latest["closing_rank"] * 3:
            verdict = "state_quota_play"
        else:
            verdict = "abroad_plan_b"
    else:
        if score >= latest["closing_score"]:
            verdict = "govt_realistic"
        elif score >= latest["closing_score"] - 15:
            verdict = "borderline"
        elif 400 <= score < latest["closing_score"]:
            verdict = "semi_govt_play"
        else:
            verdict = "abroad_plan_b"

    if air is not None:
        profile = f"est. AIR ~{air:,}" if air_is_estimate else f"AIR {air:,}"
    else:
        profile = f"{score} marks"
    close_line = f"{latest['closing_rank']:,} (≈{latest['closing_score']} marks)"
    tt: list[TalkTrackItem] = []

    # 1. The marks-vs-rank opener — every call starts here
    if air is None:
        tt.append(TalkTrackItem(
            q="You have my marks — which college can I get?",
            a=(
                "We never shortlist on marks alone — only rank. In 2024 the last govt seat "
                "(General) needed 652 marks; in 2025 the same seat went at just 525. Same seat, "
                "127 marks apart. Share the All India Rank from the scorecard and I'll map it "
                "against two years of round-wise closing data — the estimate below is score-based "
                "and roughly indicative only."
            ),
        ))

    # 2. The honest chance assessment, in their numbers
    if verdict == "govt_realistic":
        margin_line = (
            f"— that's {rank_margin:,} ranks inside the {latest['year']} close"
            if rank_margin is not None and rank_margin >= 0 else ""
        )
        tt.append(TalkTrackItem(
            q="So do we have a real government seat chance?",
            a=(
                f"Yes — at {profile} ({category}), last year's final AIQ close was {close_line} "
                f"{margin_line}. We build a 3-tier list: Dream (slightly above your rank, hoping for "
                "later-round drops), Realistic (within a 1,000–1,500 rank buffer of last year's close), "
                "and Safe (peripheral/new state govt colleges). Fill unlimited choices, dream colleges on top."
            ),
        ))
    elif verdict == "borderline":
        tt.append(TalkTrackItem(
            q="Are we in or out for a government seat?",
            a=(
                f"Honestly: borderline. {profile} vs last year's {category} close of {close_line}. "
                "Cutoffs have relaxed each year (22,663 → 24,842 → 27,360 for General), and the big "
                "movement happens in Round 2 when Round-1 toppers upgrade out. We register, fill wide, "
                "and treat the state 85% quota as the equal-priority track — do NOT rely on AIQ alone."
            ),
        ))
    elif verdict == "state_quota_play":
        tt.append(TalkTrackItem(
            q="AIQ looks gone — what now?",
            a=(
                f"At {profile}, the national 15% pool is out of realistic range for {category} "
                f"(closed {close_line}). The home-state 85% quota is now the whole game — state cutoffs "
                "run notably more relaxed than AIQ because you compete only within your state. Domicile "
                "certificate becomes the most important document in the file."
            ),
        ))
    elif verdict == "semi_govt_play":
        tt.append(TalkTrackItem(
            q="Government is out and private is ₹1 crore — what's left?",
            a=(
                f"At {profile}, the smart middle path is state Trust/Society colleges — what parents call "
                "'semi-government' (ACSR-type, GMERS-type). Private-owned but subsidised, with government-quota "
                "seats via your state counselling. In fee-capped states like UP that's ~₹13–14L/year all-in; "
                "avoid uncapped states where the same seat style costs ₹40–90L/year."
            ),
        ))
    else:
        tt.append(TalkTrackItem(
            q="Is there any India option left at all?",
            a=(
                f"Straight answer: at {profile} ({category}), a government MBBS seat isn't realistic — "
                f"last close was {close_line}. Two honest paths: a Deemed university if ₹1–2Cr total is "
                "genuinely affordable, or an NMC-compliant MBBS abroad at ₹25–35L total (English-medium, "
                "54 months + 12-month internship at the same university). That's the value conversation."
            ),
        ))

    # 3. Category-shift check — the hidden-quota screen (always ask)
    tt.append(TalkTrackItem(
        q="Is there any quota that could change this picture?",
        a=(
            "Always screen before concluding: family income below the EWS limit? (EWS closed 30,921 vs "
            "General 27,360 in 2025.) Parent in the armed forces? (CW pool in Delhi colleges + the AFMC "
            "route.) Any PwD certification? (MAMC went 103 → 43,123 for General-PwD.) An NRI relative who "
            "can sponsor? (Deemed NRI seats accept ranks up to 7–13 lakh.) Studied 11th–12th in Delhi? "
            "(DU/IPU 85% institutional quota.) Any yes changes the entire strategy."
        ),
    ))

    # 4. State-quota advice, with the state's own numbers when we have them
    state_trend_rows: list[CutoffTrendRow] = []
    state_note = None
    if payload.home_state:
        srows = STATE_AIQ_TRENDS.get(payload.home_state)
        if srows:
            state_trend_rows = [CutoffTrendRow(**r) for r in srows]
            s_latest = srows[0]
            if category == "General":
                state_note = (
                    "AIQ closing (General) in this state's govt colleges — the 85% state-quota "
                    "close for domicile holders runs more relaxed than this."
                )
            else:
                state_note = (
                    f"⚠️ General-category reference only — per-state {category} figures aren't in our "
                    f"dataset. Your {category} cutoff in this state closes SUBSTANTIALLY more relaxed "
                    "than these General numbers (see the category table above for the scale of the gap)."
                )
            cat_caveat = (
                "" if category == "General"
                else f" These are General numbers — the {category} close is much more relaxed, so treat this as a floor, not your target."
            )
            tt.append(TalkTrackItem(
                q=f"What does it take in {payload.home_state} specifically?",
                a=(
                    f"In {payload.home_state}, the {s_latest['year']} AIQ close (General) in state govt "
                    f"colleges was AIR {s_latest['closing_rank']:,} (≈{s_latest['closing_score']} marks). "
                    "The 85% state-quota close for domicile holders runs more relaxed than this — register "
                    "for both counsellings; the schedules alternate (AIQ R1 → State R1 → AIQ R2 → …) so we "
                    f"can hold a seat in one while trying to upgrade in the other.{cat_caveat}"
                ),
            ))
        else:
            tt.append(TalkTrackItem(
                q=f"How does the {payload.home_state} state quota work?",
                a=(
                    f"85% of every {payload.home_state} govt college seat is domicile-reserved and typically "
                    "closes at more relaxed ranks than AIQ. Register on the state authority's portal in "
                    "parallel with MCC — missing the state registration window is the single most common, "
                    "most avoidable mistake."
                ),
            ))
    else:
        tt.append(TalkTrackItem(
            q="Should we bother with state counselling?",
            a=(
                "Yes — first question back: which state's domicile do you hold? 85% of state govt seats "
                "are domicile-reserved at more relaxed cutoffs than AIQ. Register for BOTH counsellings, "
                "always — they alternate rounds by design."
            ),
        ))

    # 5. Money + round-rules — the two places families lose money
    tt.append(TalkTrackItem(
        q="What will all of this cost us?",
        a=(
            "Govt college: ₹10–50k/year tuition (AIIMS almost free) plus a ₹30–40k/month stipend in "
            "internship. MCC registration: ₹11,000 for govt seats (₹5,500 reserved categories); Deemed "
            "needs ₹2,05,000 upfront with a ₹2L refundable deposit. Private runs ₹60L–1.2Cr total, "
            "Deemed ₹1–2Cr. Refunds only return to the same bank account — never pay from a cyber-café card."
        ),
    ))
    tt.append(TalkTrackItem(
        q="Can we take a seat now and try for better later?",
        a=(
            "Round 1: yes — free exit, no money lost, or report and tick 'Upgradation'. Round 2: allotted "
            "means join or forfeit the deposit (₹10k govt / ₹2L deemed). Round 3: final, must join. Stray "
            "round: reject the seat and you're barred from next year's NEET — never enter Stray casually."
        ),
    ))

    return IndiaOutlook(
        verdict=verdict,
        verdict_label=VERDICT_LABELS[verdict],
        category=category,
        basis=basis,
        rank_margin=rank_margin,
        aiq_trend=[CutoffTrendRow(**r) for r in trend],
        state_trend=state_trend_rows,
        state_trend_note=state_note,
        talk_track=tt,
    )


# ---- Screener -------------------------------------------------------------
def _eligibility_checks(p: Product) -> list[dict]:
    """FMGL 2021 criteria, checked individually. NMC does not publish an official
    'recognized institutions' list — so this is a catalog-data checklist for the
    counsellor to verify further, not a certification. 'Same-institution internship'
    can't be determined from catalog data at all; always flagged for manual check."""
    return [
        {
            "key": "duration",
            "label": "Min. 54-month course duration",
            "status": "unknown" if p.duration_months is None else (
                "pass" if p.duration_months >= 54 else "fail"
            ),
        },
        {
            "key": "medium",
            "label": "Entire course in English",
            "status": "unknown" if not p.medium else (
                "pass" if "english" in p.medium.lower() else "fail"
            ),
        },
        {
            "key": "wdoms",
            "label": "Institution listed in WDOMS",
            "status": "pass" if p.wdoms_listed else "fail",
        },
        {
            "key": "internship",
            "label": "12-month internship at same institution",
            "status": "verify",  # never derivable from catalog data — always a manual check
        },
    ]


def _eligibility_verdict(checks: list[dict]) -> str:
    if any(c["status"] == "fail" for c in checks):
        return "does_not_meet"
    if any(c["status"] in ("unknown", "verify") for c in checks):
        return "verify_further"
    return "meets"


@router.post("/screen", response_model=ScreenResponse)
def screen(
    payload: ScreenRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    vertical_id: int = Depends(require_vertical),
):
    vertical = db.get(Vertical, vertical_id)
    if not vertical or vertical.slug != "mbbs":
        raise HTTPException(status_code=400, detail="Counselling screener is MBBS-only")

    if payload.air is None and payload.score is None:
        raise HTTPException(status_code=400, detail="Provide either an AIR (rank) or a NEET score")

    category = payload.category.strip()

    # Scope filter: india_only | abroad_only | both. Anything unrecognised
    # (incl. legacy values) falls back to showing everything.
    show_india = payload.preference in ("india_only", "both")
    show_abroad = payload.preference in ("abroad_only", "both")
    if not show_india and not show_abroad:
        show_india = show_abroad = True

    # Score → rank: if only a NEET score was given, convert it to an estimated AIR
    # and run the same (far richer) rank-based predictor. Keep the working visible.
    score_estimate = None
    effective_air = payload.air
    air_is_estimate = False
    if payload.air is None and payload.score is not None:
        est = estimate_air_from_score(payload.score, payload.neet_year)
        if est:
            effective_air, low, high = est
            air_is_estimate = True
            score_estimate = ScoreEstimate(
                score=payload.score,
                neet_year=payload.neet_year,
                estimated_air=effective_air,
                anchor_low_marks=low[0], anchor_low_air=low[1],
                anchor_high_marks=high[0], anchor_high_air=high[1],
                out_of_range=(low == high),
            )

    # -- India government colleges --
    # AIR is the primary match key (most verified data — AIIMS/state/deemed closing
    # ranks — is published as AIR, not score). Score-only matching only works against
    # the handful of category-level final-round rows that also carry closing_score.
    latest_year = db.scalar(select(func.max(IndiaCollegeCutoff.year)))
    india_govt: list[ScreenIndiaGovtRow] = []
    band = "unlikely"
    if show_india and latest_year:
        stmt = select(IndiaCollegeCutoff).where(
            IndiaCollegeCutoff.category == category,
            IndiaCollegeCutoff.college_type.in_(["central_govt", "state_govt"]),
            IndiaCollegeCutoff.year == latest_year,
        )
        if effective_air is not None:
            stmt = stmt.where(IndiaCollegeCutoff.closing_rank.isnot(None))
        else:
            stmt = stmt.where(IndiaCollegeCutoff.closing_score.isnot(None))
        if not payload.home_state:
            stmt = stmt.where(IndiaCollegeCutoff.quota == "AIQ")
        rows = db.scalars(stmt).all()
        if payload.home_state:
            target = _norm_state(payload.home_state)
            rows = [r for r in rows if _norm_state(r.state) == target]

        groups: dict[tuple, list[IndiaCollegeCutoff]] = {}
        for r in rows:
            groups.setdefault((r.college_name, r.quota), []).append(r)

        best_round_rank = None  # lowest index in ROUND_ORDER reached across all matches
        for (_, _), group_rows in groups.items():
            group_rows.sort(key=lambda r: ROUND_ORDER.index(r.round) if r.round in ROUND_ORDER else 99)
            for r in group_rows:
                # Lower AIR is better (eligible if candidate's rank <= closing rank);
                # higher score is better (eligible if candidate's score >= closing score).
                eligible = (
                    effective_air is not None and r.closing_rank is not None and effective_air <= r.closing_rank
                ) or (
                    effective_air is None and r.closing_score is not None and payload.score >= r.closing_score
                )
                if eligible:
                    india_govt.append(
                        ScreenIndiaGovtRow(
                            college_name=r.college_name,
                            college_type=r.college_type,
                            state=r.state,
                            quota=r.quota,
                            round_tag=r.round,
                            is_specific_college=r.round != "final",
                            closing_rank=r.closing_rank,
                            closing_score=r.closing_score,
                            year=r.year,
                            annual_fee=r.annual_fee,
                            source_url=r.source_url,
                            source_note=r.source_note,
                        )
                    )
                    idx = ROUND_ORDER.index(r.round) if r.round in ROUND_ORDER else 99
                    if best_round_rank is None or idx < best_round_rank:
                        best_round_rank = idx
                    break  # earliest reachable round for this college/quota only

        if best_round_rank == 0:
            band = "comfortable"
        elif best_round_rank is not None:
            band = "borderline"
        else:
            band = "unlikely"

        # Collapse duplicate seats (same college imported under two name strings)
        india_govt = _dedupe_govt(india_govt)

        # Sort matches so the "best" (closest) colleges appear first, and limit to top 10
        if effective_air is not None:
            india_govt.sort(key=lambda x: (x.closing_rank is None, x.closing_rank))
        else:
            india_govt.sort(key=lambda x: (x.closing_score is None, -(x.closing_score or 0)))
        
        india_govt = india_govt[:10]

    # -- India private / deemed (from Products catalog, budget-gated) --
    india_private: list[ScreenIndiaPrivateRow] = []
    if show_india:
        stmt = select(Product).where(
            Product.vertical_id == vertical_id,
            Product.kind == "india_private_college",
            Product.active.is_(True),
        )
        if payload.budget_lakh:
            stmt = stmt.where(
                or_(Product.budget_min_lakh.is_(None), Product.budget_min_lakh <= payload.budget_lakh),
                or_(Product.budget_max_lakh.is_(None), Product.budget_max_lakh >= payload.budget_lakh),
            )
        for p in db.scalars(stmt).all():
            india_private.append(
                ScreenIndiaPrivateRow(college_name=p.name, annual_fee=p.price, details=p.details)
            )

    # -- Borderline-govt guidance --
    india_guidance = None
    if show_india and band in ("borderline", "unlikely"):
        playbook_rows = db.scalars(
            select(CounsellingRound).order_by(CounsellingRound.order_index)
        ).all()
        india_guidance = ScreenGuidance(
            band=band,
            rounds=[
                ScreenGuidanceRound(
                    round_key=r.round_key,
                    round_label=r.round_label,
                    typical_window=r.typical_window,
                    what_happens=r.what_happens,
                    what_changes=r.what_changes_template.format(
                        state=payload.home_state or "your home state", category=category
                    ),
                )
                for r in playbook_rows
            ],
        )

    # -- Abroad (from Products catalog) --
    abroad: list[ScreenAbroadRow] = []
    if show_abroad:
        stmt = select(Product).where(
            Product.vertical_id == vertical_id,
            Product.kind == "abroad_university",
            Product.active.is_(True),
        )
        if payload.budget_lakh:
            stmt = stmt.where(
                or_(Product.budget_min_lakh.is_(None), Product.budget_min_lakh <= payload.budget_lakh),
                or_(Product.budget_max_lakh.is_(None), Product.budget_max_lakh >= payload.budget_lakh),
            )
        if payload.country_preference:
            stmt = stmt.where(Product.country.in_(payload.country_preference))
        for p in db.scalars(stmt).all():
            checks = _eligibility_checks(p)
            abroad.append(
                ScreenAbroadRow(
                    product_id=p.id,
                    name=p.name,
                    country=p.country,
                    price=p.price,
                    budget_min_lakh=p.budget_min_lakh,
                    budget_max_lakh=p.budget_max_lakh,
                    duration_months=p.duration_months,
                    medium=p.medium,
                    fmge_pass_rate=p.fmge_pass_rate,
                    eligibility=_eligibility_verdict(checks),
                    eligibility_checks=checks,
                )
            )
        if payload.budget_lakh:
            abroad.sort(key=lambda a: abs((a.budget_max_lakh or payload.budget_lakh) - payload.budget_lakh))
        else:
            abroad.sort(key=lambda a: (a.budget_min_lakh is None, a.budget_min_lakh or 0))

    if payload.air is not None:
        profile_label = f"AIR {payload.air}"
    elif air_is_estimate:
        profile_label = f"est. AIR ~{effective_air:,} ({payload.score}/720)"
    else:
        profile_label = f"score {payload.score}"
    talking_points = []
    if show_india:
        if not latest_year:
            talking_points.append(
                "No verified India closing-rank data loaded yet — India govt/private results are unavailable until a cutoff dataset is imported."
            )
        elif india_govt:
            talking_points.append(
                f"At {profile_label}, government options exist — lead with those before discussing private/abroad."
            )
        else:
            talking_points.append(
                "No verified government match at this score/category — set expectations early and discuss the realistic alternatives."
            )
    if show_abroad and abroad:
        budget_note = f"within ₹{payload.budget_lakh}L budget" if payload.budget_lakh else "across all budget bands"
        talking_points.append(
            f"{len(abroad)} abroad option(s) matched {budget_note} — compare FMGE pass rate, not just cost."
        )

    return ScreenResponse(
        india_govt=india_govt,
        india_govt_data_available=bool(latest_year),
        india_private=india_private,
        india_guidance=india_guidance,
        india_outlook=(
            _india_outlook(payload, category, air=effective_air, air_is_estimate=air_is_estimate)
            if show_india else None
        ),
        abroad=abroad,
        talking_points=talking_points,
        score_estimate=score_estimate,
    )


@router.post("/screen/report")
def screen_report(
    payload: ScreenReportRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    vertical_id: int = Depends(require_vertical),
):
    """Run the screener and return the results as a branded PDF report."""
    result = screen(payload, db, user, vertical_id)
    pdf = render_screen_report(
        payload,
        result,
        student_name=payload.student_name,
        counsellor_name=user.name,
    )
    student = (payload.student_name or "student").strip().replace(" ", "_")
    filename = f"NEET_Screening_Report_{student}.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
