"""Mint an inbound-lead API key for a vertical. Prints the plaintext ONCE —
only its hash is stored, so copy it now.

Run: backend/.venv/Scripts/python.exe backend/scripts/create_api_key.py <vertical_slug> [name] [source]
Example: ... create_api_key.py careers "FB — Careers" facebook
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db import SessionLocal  # noqa: E402
from app.models import ApiKey, Vertical  # noqa: E402
from app.security import generate_api_key  # noqa: E402


def main():
    slug = sys.argv[1] if len(sys.argv) > 1 else "careers"
    name = sys.argv[2] if len(sys.argv) > 2 else f"Inbound — {slug}"
    source = sys.argv[3] if len(sys.argv) > 3 else "facebook"

    db = SessionLocal()
    try:
        vertical = db.query(Vertical).filter(Vertical.slug == slug).first()
        if not vertical:
            slugs = [v.slug for v in db.query(Vertical).all()]
            print(f"ERROR: no vertical '{slug}'. Available: {slugs}")
            return
        plaintext, prefix, key_hash = generate_api_key()
        key = ApiKey(
            name=name, key_prefix=prefix, key_hash=key_hash,
            vertical_id=vertical.id, source=source, active=True,
        )
        db.add(key)
        db.commit()
        db.refresh(key)
        print("=" * 64)
        print(f"  API key created  (id={key.id})")
        print(f"  name     : {name}")
        print(f"  vertical : {vertical.name} (id={vertical.id}, slug={slug})")
        print(f"  source   : {source}")
        print("-" * 64)
        print(f"  KEY (copy now, shown once):\n  {plaintext}")
        print("=" * 64)
    finally:
        db.close()


if __name__ == "__main__":
    main()
