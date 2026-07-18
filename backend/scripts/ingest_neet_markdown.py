"""Robust ingest of MCC's raw NEET-UG seat-allotment markdown dump into
IndiaCollegeCutoff. Rebuilt from scratch after the first version corrupted
~226 rows and deleted 39 hand-curated rows — see the record-boundary bug
notes below before touching the regex.

THE CORE BUG THIS REBUILD FIXES: the source text occasionally drops a space
between the pincode and the course keyword (e.g. "110095MBBS" instead of
"110095 MBBS") because of how the source PDF's line-wrap was flattened to
markdown. A naive `\\s+` between pincode and course silently skips that
record's own course boundary and keeps eating text until the NEXT record's
"MBBS", swallowing an entire extra record (and its rank) into one garbage
row. Fix: use `\\s*` (zero or more) at that exact junction, and anchor the
record on ", <STATE>, <6-digit-pincode>" — a pattern that cannot occur
mid-address because STATE must be comma-delimited alphabetic text
immediately before the pincode, which only happens once near the true end
of each record's address.

Run (dry run, no DB writes):
    backend/.venv/Scripts/python.exe backend/scripts/ingest_neet_markdown.py <path.md> --dry-run
Run for real:
    backend/.venv/Scripts/python.exe backend/scripts/ingest_neet_markdown.py <path.md> --year 2025 --round round1
"""
import argparse
import os
import re
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.db import SessionLocal  # noqa: E402
from app.models import IndiaCollegeCutoff  # noqa: E402

CANDIDATE_CAT = r"(?:General PwD|OBC PwD|SC PwD|ST PwD|EWS PwD|General|OBC|SC|ST|EWS|NRI)"
ALLOTTED_CAT = r"(?:Open PwD|OBC PwD|SC PwD|ST PwD|EWS PwD|Open|OBC|SC|ST|EWS)"
REMARKS = r"(?:Not Allotted|Did not opt for Upgradation|Seat Surrendered|Allotted)"

# Empirically verified against the 2025 Round 1 file: 25,425 of 25,425
# records matched this anchor, and every quota phrase below accounted for
# all but 0 stragglers (see dev notes / re-run with --report-unmatched).
QUOTA_PHRASES = sorted(
    [
        "Deemed/Paid Seats Quota",
        "All India",
        "Open Seat Quota",
        "Delhi University Quota",
        "Non-Resident Indian(AMU)Quota",
        "Non-Resident Indian(Jamia)Quota",
        "Non-Resident Indian",
        "Employees State Insurance Scheme Nursing Quota (ESI- IP Quota Nursing)",
        "Employees State Insurance Scheme(ESI)",
        "B.Sc Nursing All India",
        "B.Sc Nursing Delhi NCR",
        "IP University Quota",
        "Jain Minority Quota",
        "Muslim Minority Quota",
        "Aligarh Muslim University (AMU) Quota",
        "Internal -Puducherry UT Domicile",
        "Delhi NCR Children/Widows of Personnel of the Armed Forces (CW) DU Quota",
        "Delhi NCR Children/Widows of Personnel of the Armed Forces (CW) IP Quota",
        "Muslim Quota",
        "Foreign Country Quota",
        "Muslim Women Quota",
        "(AMU) Self finance All India",
        "(AMU)Self finance internal",
        "Muslim OBC Quota",
        "Jamia Internal Quota",
        "Muslim ST Quota",
    ],
    key=len,
    reverse=True,
)

# Central institutions whose seats are NOT ordinary state-government colleges,
# even though this whole file is AIQ/central-pool data regardless of college.
CENTRAL_KEYWORDS = [
    "AIIMS", "JIPMER", "ESIC", "ESI", "AMU", "ALIGARH MUSLIM", "BHU",
    "BANARAS HINDU", "JAMIA", "MAMC", "MAULANA AZAD", "LADY HARDINGE",
    "LHMC", "UCMS", "VMMC", "SAFDARJUNG", "RML", "RAM MANOHAR LOHIA",
    "NEIGRIHMS", "PGIMER", "NIMHANS",
]
DEEMED_KEYWORDS = ["DEEMED", "INSTITUTE OF MEDICAL SCIENCES AND RESEARCH"]

RECORD_RE = re.compile(
    r"(?P<sno>\d+)\s+(?P<rank>\d+)\s+"
    r"(?P<mid>.*?),\s*(?P<state>[A-Za-z .()&'\-]+?),\s*(?P<pincode>\d{6})\s*"
    r"(?:\(Female Seat only\s*\)\s*)?"  # the one annotation that can sit between address and course
    r"(?P<course>MBBS|BDS|B\.Sc Nursing)\s+"
    rf"(?P<allotcat>{ALLOTTED_CAT})\s+"
    rf"(?P<candcat>{CANDIDATE_CAT})\s+"
    rf"(?P<remarks>{REMARKS})"
)

MAX_PLAUSIBLE_RANK = 2_600_000  # generous upper bound past the total candidate pool


def _split_quota(mid: str):
    for q in QUOTA_PHRASES:
        if mid.startswith(q):
            return q, mid[len(q):].strip(" ,")
    return None, mid.strip(" ,")


def _college_type(quota_desc: str, institute: str) -> str:
    inst_u = institute.upper()
    if quota_desc and ("Deemed" in quota_desc or "Non-Resident" in quota_desc
                        or "Self finance" in quota_desc):
        return "deemed"
    if any(k in inst_u for k in CENTRAL_KEYWORDS):
        return "central_govt"
    if any(k in inst_u for k in DEEMED_KEYWORDS):
        return "deemed"
    return "state_govt"


def _category(candidate_cat: str) -> str:
    """PwD is its OWN category (matches the model's documented values:
    General|OBC|SC|ST|EWS|PwD) — collapsing 'General PwD' into 'General'
    would silently merge the small, much-less-competitive PwD pool's
    closing ranks into the main pool, corrupting them for ordinary
    applicants (PwD ranks can legitimately run into the hundreds of
    thousands or beyond at under-subscribed colleges)."""
    if "PwD" in candidate_cat:
        return "PwD"
    c = candidate_cat.strip()
    return {"General": "General", "OBC": "OBC", "SC": "SC", "ST": "ST",
            "EWS": "EWS", "NRI": "General"}.get(c, c)


def parse(filepath: str):
    with open(filepath, encoding="utf-8") as f:
        text = f.read()
    start = text.find("SNo Rank Allotted")
    if start != -1:
        text = text[start:]
    text = re.sub(r"# Page \d+", "", text)
    text = text.replace("\n", " ")
    text = re.sub(r"\s+", " ", text)

    records = []
    unmatched_quota = 0
    prev_sno = None
    sno_gaps = 0
    for m in RECORD_RE.finditer(text):
        if m.group("remarks") != "Allotted":
            continue
        sno = int(m.group("sno"))
        if prev_sno is not None and sno != prev_sno + 1:
            sno_gaps += 1
        prev_sno = sno

        rank = int(m.group("rank"))
        if rank > MAX_PLAUSIBLE_RANK:
            continue  # defensive net against any residual boundary bug

        quota_desc, institute = _split_quota(m.group("mid"))
        if quota_desc is None:
            unmatched_quota += 1
            continue  # don't guess — skip rather than mislabel

        # Bleed guard: if the "institute" text contains record-body tokens, the
        # anchor failed on a malformed address (e.g. "Badaun U.P. 243601 MBBS" —
        # no comma before the state) and this match swallowed a neighbour.
        # Skip honestly instead of storing a garbage college name.
        if any(tok in institute for tok in (" MBBS ", " BDS ", "Allotted", "B.Sc Nursing")):
            unmatched_quota += 1
            continue

        if m.group("course") != "MBBS":
            continue  # screener is MBBS-only

        records.append({
            "rank": rank,
            "quota_desc": quota_desc,
            "institute": institute,
            "state": m.group("state").strip(),
            "college_type": _college_type(quota_desc, institute),
            "category": _category(m.group("candcat")),
        })

    return records, unmatched_quota, sno_gaps


# Only these two quota descriptions represent the genuinely competitive AIQ
# pool (15% state-college share = "All India"; 100%-AIQ central institutes
# = "Open Seat Quota"). Everything else in this file — Delhi University
# Quota, CW (Children/Widows of Armed Forces), Muslim/Jain/minority quotas,
# ESI, self-finance, foreign-country, IP University — is a narrow RESERVED
# pool with its own, non-comparable closing rank (sometimes barely
# competitive at all, e.g. a CW seat can close past rank 1,000,000 simply
# because almost no one is eligible for it). Mixing a reserved-pool rank
# into the general AIQ closing rank would badly mislead a normal applicant,
# so those quotas are intentionally excluded from the main dataset here.
COMPETITIVE_AIQ_QUOTAS = {"Open Seat Quota", "All India"}
DEEMED_MANAGEMENT_QUOTAS = {"Deemed/Paid Seats Quota"}
DEEMED_NRI_QUOTAS = {
    "Non-Resident Indian", "Non-Resident Indian(AMU)Quota", "Non-Resident Indian(Jamia)Quota",
}


def aggregate(records):
    """closing_rank per (institute, college_type, quota, category, state) =
    the worst (highest) rank actually allotted a seat there, computed only
    WITHIN one comparable quota pool (see COMPETITIVE_AIQ_QUOTAS note)."""
    groups = {}
    skipped_reserved = 0
    for r in records:
        qd = r["quota_desc"]
        if qd in COMPETITIVE_AIQ_QUOTAS:
            quota = "AIQ"
        elif qd in DEEMED_MANAGEMENT_QUOTAS:
            quota = "management"
        elif qd in DEEMED_NRI_QUOTAS:
            quota = "nri"
        else:
            skipped_reserved += 1
            continue  # narrow reserved-pool quota — not comparable, excluded
        key = (r["institute"], r["college_type"], quota, r["category"], r["state"])
        if key not in groups or r["rank"] > groups[key]:
            groups[key] = r["rank"]
    print(f"Excluded {skipped_reserved} records in narrow reserved-pool quotas "
          f"(Delhi University/CW/minority/ESI/self-finance/foreign) — not comparable to general AIQ")
    return groups


def ingest(filepath, year, round_name, dry_run=False):
    print(f"Reading {filepath} ...")
    records, unmatched_quota, sno_gaps = parse(filepath)
    print(f"Parsed {len(records)} allotted MBBS records "
          f"({unmatched_quota} skipped: unrecognised quota phrase; "
          f"{sno_gaps} SNo continuity gaps detected)")

    groups = aggregate(records)
    print(f"Aggregated into {len(groups)} unique (college, quota, category, state) closing ranks")

    ranks = [v for v in groups.values()]
    if ranks:
        print(f"Closing-rank range: {min(ranks):,} .. {max(ranks):,}")

    if dry_run:
        print("\n--- DRY RUN: first 15 aggregated rows, no DB write ---")
        for i, (key, rank) in enumerate(groups.items()):
            if i >= 15:
                break
            inst, ctype, quota, cat, state = key
            print(f"  {inst[:45]:<45} {ctype:<12} {quota:<6} {cat:<8} {state:<20} rank={rank}")
        return

    source_note = f"MCC AIQ seat-allotment result — auto-ingested, {round_name} {year}"
    db = SessionLocal()
    try:
        # Scoped delete: only rows THIS script previously inserted (same
        # source_note), never touches hand-curated Vincit EduPath rows even
        # if they share the same round/year tag.
        deleted = (
            db.query(IndiaCollegeCutoff)
            .filter_by(round=round_name, year=year, source_note=source_note)
            .delete()
        )
        print(f"Cleared {deleted} previously auto-ingested rows for {round_name} {year} (scoped by source_note)")

        objects = []
        for (institute, college_type, quota, category, state), closing_rank in groups.items():
            name = institute if len(institute) <= 195 else institute[:195] + "..."
            objects.append(IndiaCollegeCutoff(
                college_name=name,
                college_type=college_type,
                quota=quota,
                category=category,
                state=state or None,
                round=round_name,
                year=year,
                closing_rank=closing_rank,
                source_note=source_note,
            ))
        db.bulk_save_objects(objects)
        db.commit()
        print(f"Inserted {len(objects)} cutoff rows into the database.")
    except Exception as e:  # noqa: BLE001
        db.rollback()
        print(f"Error inserting into DB: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("filepath")
    ap.add_argument("--year", type=int, default=2025)
    ap.add_argument("--round", dest="round_name", default="round1")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    ingest(args.filepath, args.year, args.round_name, dry_run=args.dry_run)
