"""Excel parsing + lead import helpers."""
from io import BytesIO

import pandas as pd

# Lead fields a column may map onto
MAPPABLE_FIELDS = [
    "name",
    "email",
    "phone",
    "company",
    "source",
    "notes",
    "location",
    "neet_score",
    "neet_exam_year",
    "preferred_countries",
    "alt_phone",
    "budget",
    "age",
    "experience",
    "qualification",
    "profile",
]


def read_excel(content: bytes) -> pd.DataFrame:
    """Read first sheet, treat everything as string, drop fully-empty rows."""
    df = pd.read_excel(BytesIO(content), dtype=str)
    df = df.dropna(how="all")
    df.columns = [str(c).strip() for c in df.columns]
    return df


def preview(content: bytes, sample_size: int = 5) -> dict:
    df = read_excel(content)
    sample = df.head(sample_size).where(pd.notna(df), None).to_dict(orient="records")
    return {
        "columns": list(df.columns),
        "sample": sample,
        "total_rows": int(len(df)),
    }


def _clean(val) -> str | None:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return None
    s = str(val).strip()
    return s or None


def map_rows(content: bytes, mapping: dict[str, str]) -> list[dict]:
    """Map sheet rows to lead dicts using {lead_field: column_name}."""
    df = read_excel(content)
    rows: list[dict] = []
    for _, r in df.iterrows():
        lead = {}
        for field in MAPPABLE_FIELDS:
            col = mapping.get(field)
            if col and col in df.columns:
                lead[field] = _clean(r[col])
        # A row needs at least a name or some contact info to be useful
        if lead.get("name") or lead.get("email") or lead.get("phone"):
            if not lead.get("name"):
                lead["name"] = lead.get("email") or lead.get("phone")
            rows.append(lead)
    return rows
