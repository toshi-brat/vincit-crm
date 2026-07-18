"""Load backend/seed_data/abroad_universities.json into the products catalogue.

Idempotent: matches on (vertical_id, name) — updates fee fields if the college
already exists, inserts it if not. Safe to re-run after editing the JSON.

Run: backend/.venv/Scripts/python.exe backend/scripts/import_abroad_universities.py
Optional: pass a vertical slug (default 'mbbs').
"""
import json
import sys
from pathlib import Path

# Allow "python backend/scripts/import_abroad_universities.py" from repo root.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402

from app.db import SessionLocal  # noqa: E402
from app.models import Product, Vertical  # noqa: E402

SRC = Path(__file__).resolve().parent.parent / "seed_data" / "abroad_universities.json"

# JSON key -> Product column
FIELD_MAP = {
    "country": "country",
    "city": "city",
    "tuition_fee_annual": "tuition_fee",
    "mess_fee_annual": "mess_fee",
    "hostel_fee_annual": "hostel_fee",
    "otc_one_time": "otc_fee",
    "counselling_fee_one_time": "counselling_fee",
    "trc_one_time": "trc_fee",
    "fmge_exam_fee_annual": "fmge_exam_fee",
    "currency": "fee_currency",
    "medium": "medium",
    "recognised_by": "recognised_by",
    "tagline": "tagline",
}


def main(slug: str = "mbbs") -> None:
    with open(SRC, encoding="utf-8") as f:
        data = json.load(f)

    db = SessionLocal()
    try:
        vertical = db.scalar(select(Vertical).where(Vertical.slug == slug))
        if not vertical:
            raise SystemExit(f"Vertical '{slug}' not found")

        created = updated = 0
        for c in data["colleges"]:
            name = c["college_name"].strip()
            fields = {}
            for jkey, col in FIELD_MAP.items():
                v = c.get(jkey)
                if v is not None:
                    fields[col] = v
            # Highlights: list -> newline-separated text (one bullet per line).
            hl = c.get("highlights")
            if hl:
                fields["highlights"] = "\n".join(str(x).strip() for x in hl if str(x).strip())
            # Preserve the source notes in the existing free-text details field.
            note = c.get("notes")
            if note:
                fields["details"] = note

            existing = db.scalar(
                select(Product).where(
                    Product.vertical_id == vertical.id, Product.name == name
                )
            )
            if existing:
                for col, v in fields.items():
                    setattr(existing, col, v)
                updated += 1
            else:
                db.add(
                    Product(
                        vertical_id=vertical.id,
                        name=name,
                        kind="abroad_university",
                        active=True,
                        **fields,
                    )
                )
                created += 1

        db.commit()
        print(f"Done. created={created} updated={updated} (vertical={slug})")
    finally:
        db.close()


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "mbbs")
