import os
import uuid
from pathlib import Path

# Persisted via a Docker volume in production (see docker-compose.yml) so
# uploaded templates and generated reports survive container rebuilds.
DATA_DIR = Path(os.environ.get("DATA_DIR", "data"))
TEMPLATES_DIR = DATA_DIR / "report_templates"
GENERATED_DIR = DATA_DIR / "generated_reports"
GENERATED_RESUMES_DIR = DATA_DIR / "generated_resumes"
PRODUCT_IMAGES_DIR = DATA_DIR / "product_images"

TEMPLATES_DIR.mkdir(parents=True, exist_ok=True)
GENERATED_DIR.mkdir(parents=True, exist_ok=True)
GENERATED_RESUMES_DIR.mkdir(parents=True, exist_ok=True)
PRODUCT_IMAGES_DIR.mkdir(parents=True, exist_ok=True)


def save_product_image(content: bytes, ext: str) -> str:
    """Store a product logo/photo; returns the bare filename (not the path —
    the directory is environment-specific, so only the name goes in the DB)."""
    name = f"{uuid.uuid4().hex}{ext.lower()}"
    (PRODUCT_IMAGES_DIR / name).write_bytes(content)
    return name


def product_image_path(name: str) -> Path:
    """Resolve a stored filename inside PRODUCT_IMAGES_DIR, refusing traversal."""
    p = (PRODUCT_IMAGES_DIR / name).resolve()
    if p.parent != PRODUCT_IMAGES_DIR.resolve():
        raise ValueError("Invalid image name")
    return p


def save_template(content: bytes, original_filename: str) -> str:
    ext = Path(original_filename).suffix or ".docx"
    name = f"{uuid.uuid4().hex}{ext}"
    path = TEMPLATES_DIR / name
    path.write_bytes(content)
    return str(path)


def save_generated(content: bytes, ext: str = ".docx") -> str:
    name = f"{uuid.uuid4().hex}{ext}"
    path = GENERATED_DIR / name
    path.write_bytes(content)
    return str(path)


def save_generated_resume(content: bytes, ext: str = ".pdf") -> str:
    name = f"{uuid.uuid4().hex}{ext}"
    path = GENERATED_RESUMES_DIR / name
    path.write_bytes(content)
    return str(path)
