from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from PIL import Image as PILImage
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user, require_admin, require_vertical, user_vertical_ids
from ..models import Lead, Product, User
from ..schemas import ProductCreate, ProductListOut, ProductOut, ProductUpdate
from ..services.files import product_image_path, save_product_image

router = APIRouter(prefix="/products", tags=["products"])

IMAGE_KINDS = {"logo": "logo_path", "photo": "photo_path"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
IMAGE_MAX_BYTES = 4 * 1024 * 1024  # 4MB
IMAGE_MEDIA = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}


def _image_attr_or_400(kind: str) -> str:
    attr = IMAGE_KINDS.get(kind)
    if not attr:
        raise HTTPException(status_code=400, detail="kind must be 'logo' or 'photo'")
    return attr


@router.get("", response_model=list[ProductListOut])
def list_products(
    db: Session = Depends(get_db),
    vertical_id: int = Depends(require_vertical),
    include_inactive: bool = False,
    kind: str | None = None,
):
    """Products of the active vertical, with how many leads are interested in each."""
    stmt = (
        select(Product, func.count(Lead.id).label("lead_count"))
        .outerjoin(Lead, Lead.product_id == Product.id)
        .where(Product.vertical_id == vertical_id)
        .group_by(Product.id)
        .order_by(Product.name)
    )
    if not include_inactive:
        stmt = stmt.where(Product.active.is_(True))
    if kind:
        stmt = stmt.where(Product.kind == kind)
    rows = db.execute(stmt).all()
    out = []
    for product, lead_count in rows:
        item = ProductListOut.model_validate(product)
        item.lead_count = lead_count
        out.append(item)
    return out


@router.post("", response_model=ProductOut, status_code=201)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    if payload.vertical_id not in user_vertical_ids(db, admin):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    product = Product(**payload.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.patch("/{product_id}", response_model=ProductOut, dependencies=[Depends(require_admin)])
def update_product(
    product_id: int, payload: ProductUpdate, db: Session = Depends(get_db)
):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(product, k, v)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/{product_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_product(product_id: int, db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    # Detach leads first (interest history stays in activity log)
    db.query(Lead).filter(Lead.product_id == product_id).update(
        {Lead.product_id: None}
    )
    db.delete(product)
    db.commit()


# ---- Brochure imagery (logo + campus photo) --------------------------------
@router.post(
    "/{product_id}/image/{kind}",
    response_model=ProductOut,
    dependencies=[Depends(require_admin)],
)
async def upload_product_image(
    product_id: int,
    kind: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Attach a logo or campus photo to a product (PNG/JPG/WEBP, ≤4MB).
    Replaces any existing image of that kind; renders into the brochure PDF."""
    attr = _image_attr_or_400(kind)
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    ext = Path(file.filename or "").suffix.lower()
    if ext not in IMAGE_EXTS:
        raise HTTPException(status_code=400, detail="Use a .png, .jpg or .webp image")
    content = await file.read()
    if len(content) > IMAGE_MAX_BYTES:
        raise HTTPException(status_code=400, detail="Image too large (max 4MB)")
    try:
        img = PILImage.open(BytesIO(content))
        img.verify()  # actually an image, not a renamed payload
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=400, detail="File is not a valid image")

    # Replace: remove the old file (best-effort), save the new one
    old = getattr(product, attr)
    if old:
        try:
            product_image_path(old).unlink(missing_ok=True)
        except ValueError:
            pass
    setattr(product, attr, save_product_image(content, ext))
    db.commit()
    db.refresh(product)
    return product


@router.get("/{product_id}/image/{kind}")
def get_product_image(
    product_id: int,
    kind: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    attr = _image_attr_or_400(kind)
    product = db.get(Product, product_id)
    name = getattr(product, attr, None) if product else None
    if not product or not name:
        raise HTTPException(status_code=404, detail="No image")
    try:
        path = product_image_path(name)
    except ValueError:
        raise HTTPException(status_code=404, detail="No image")
    if not path.exists():
        raise HTTPException(status_code=404, detail="No image")
    return FileResponse(path, media_type=IMAGE_MEDIA.get(path.suffix.lower(), "application/octet-stream"))


@router.delete(
    "/{product_id}/image/{kind}",
    response_model=ProductOut,
    dependencies=[Depends(require_admin)],
)
def delete_product_image(product_id: int, kind: str, db: Session = Depends(get_db)):
    attr = _image_attr_or_400(kind)
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    name = getattr(product, attr)
    if name:
        try:
            product_image_path(name).unlink(missing_ok=True)
        except ValueError:
            pass
        setattr(product, attr, None)
        db.commit()
        db.refresh(product)
    return product
