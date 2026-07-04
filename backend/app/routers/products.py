from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import require_admin, require_vertical, user_vertical_ids
from ..models import Lead, Product, User
from ..schemas import ProductCreate, ProductListOut, ProductOut, ProductUpdate

router = APIRouter(prefix="/products", tags=["products"])


@router.get("", response_model=list[ProductListOut])
def list_products(
    db: Session = Depends(get_db),
    vertical_id: int = Depends(require_vertical),
    include_inactive: bool = False,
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
