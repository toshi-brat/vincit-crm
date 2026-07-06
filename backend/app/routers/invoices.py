from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import require_admin, require_module, user_vertical_ids
from ..models import Invoice, InvoiceLine, InvoiceStatus, Lead, Payment, User, Vertical
from ..schemas import (
    InvoiceCreate,
    InvoiceLineOut,
    InvoiceListOut,
    InvoiceOut,
    InvoiceUpdate,
    PaymentCreate,
    PaymentOut,
)

router = APIRouter(
    prefix="/invoices", tags=["invoices"], dependencies=[Depends(require_module("accounts"))]
)


def _next_number(db: Session, vertical: Vertical) -> str:
    count = (
        db.scalar(select(func.count(Invoice.id)).where(Invoice.vertical_id == vertical.id))
        or 0
    )
    return f"INV-{vertical.slug.upper()}-{count + 1:04d}"


def _to_out(invoice: Invoice) -> InvoiceOut:
    subtotal = sum(l.quantity * l.unit_price for l in invoice.lines)
    tax_amount = subtotal * (invoice.tax_percent / 100)
    total = subtotal + tax_amount
    paid_total = sum(p.amount for p in invoice.payments)
    balance_due = total - paid_total

    status = invoice.status.value
    if (
        status == "sent"
        and invoice.due_date
        and invoice.due_date < date.today()
        and balance_due > 0
    ):
        status = "overdue"

    return InvoiceOut(
        id=invoice.id,
        vertical_id=invoice.vertical_id,
        lead_id=invoice.lead_id,
        number=invoice.number,
        client_name=invoice.client_name,
        client_email=invoice.client_email,
        client_phone=invoice.client_phone,
        client_address=invoice.client_address,
        issue_date=invoice.issue_date,
        due_date=invoice.due_date,
        currency=invoice.currency,
        tax_percent=invoice.tax_percent,
        notes=invoice.notes,
        status=status,
        subtotal=round(subtotal, 2),
        tax_amount=round(tax_amount, 2),
        total=round(total, 2),
        paid_total=round(paid_total, 2),
        balance_due=round(balance_due, 2),
        lines=[
            InvoiceLineOut(
                id=l.id,
                description=l.description,
                quantity=l.quantity,
                unit_price=l.unit_price,
                amount=round(l.quantity * l.unit_price, 2),
            )
            for l in invoice.lines
        ],
        payments=[PaymentOut.model_validate(p) for p in invoice.payments],
        created_at=invoice.created_at,
        updated_at=invoice.updated_at,
    )


def _get_invoice_or_404(db: Session, invoice_id: int) -> Invoice:
    invoice = db.get(
        Invoice,
        invoice_id,
        options=[joinedload(Invoice.lines), joinedload(Invoice.payments)],
    )
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return invoice


@router.get("", response_model=list[InvoiceListOut])
def list_invoices(
    vertical_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("accounts")),
):
    if vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    invoices = db.scalars(
        select(Invoice)
        .options(joinedload(Invoice.lines), joinedload(Invoice.payments))
        .where(Invoice.vertical_id == vertical_id)
        .order_by(Invoice.created_at.desc())
    ).unique().all()
    out = [_to_out(i) for i in invoices]
    return [
        InvoiceListOut(
            id=o.id, number=o.number, client_name=o.client_name, issue_date=o.issue_date,
            due_date=o.due_date, status=o.status, currency=o.currency, total=o.total,
            balance_due=o.balance_due,
        )
        for o in out
    ]


@router.get("/{invoice_id}", response_model=InvoiceOut)
def get_invoice(
    invoice_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("accounts")),
):
    invoice = _get_invoice_or_404(db, invoice_id)
    if invoice.vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=404, detail="Invoice not found")
    return _to_out(invoice)


@router.post("", response_model=InvoiceOut, status_code=201)
def create_invoice(
    payload: InvoiceCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("accounts")),
):
    if payload.vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    vertical = db.get(Vertical, payload.vertical_id)
    if not vertical:
        raise HTTPException(status_code=404, detail="Vertical not found")

    client_name = payload.client_name
    client_email = payload.client_email
    client_phone = payload.client_phone
    lead = None
    if payload.lead_id:
        lead = db.get(Lead, payload.lead_id)
        if not lead or lead.vertical_id != payload.vertical_id:
            raise HTTPException(status_code=400, detail="Lead not found in this vertical")
        client_name = client_name or lead.name
        client_email = client_email or lead.email
        client_phone = client_phone or lead.phone

    if not client_name:
        raise HTTPException(status_code=400, detail="client_name is required (or pick a lead)")

    invoice = Invoice(
        vertical_id=payload.vertical_id,
        lead_id=payload.lead_id,
        number=_next_number(db, vertical),
        client_name=client_name,
        client_email=client_email,
        client_phone=client_phone,
        client_address=payload.client_address,
        issue_date=payload.issue_date or date.today(),
        due_date=payload.due_date,
        currency=payload.currency,
        tax_percent=payload.tax_percent,
        notes=payload.notes,
        created_by=user.id,
        lines=[
            InvoiceLine(description=l.description, quantity=l.quantity, unit_price=l.unit_price)
            for l in payload.lines
        ],
    )
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return _to_out(invoice)


@router.patch("/{invoice_id}", response_model=InvoiceOut)
def update_invoice(
    invoice_id: int,
    payload: InvoiceUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("accounts")),
):
    invoice = _get_invoice_or_404(db, invoice_id)
    if invoice.vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=404, detail="Invoice not found")

    data = payload.model_dump(exclude_unset=True)
    lines = data.pop("lines", None)
    if "status" in data:
        try:
            data["status"] = InvoiceStatus(data["status"])
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid status")

    for k, v in data.items():
        setattr(invoice, k, v)

    if lines is not None:
        invoice.lines.clear()
        for l in lines:
            invoice.lines.append(
                InvoiceLine(
                    description=l["description"],
                    quantity=l["quantity"],
                    unit_price=l["unit_price"],
                )
            )

    db.commit()
    db.refresh(invoice)
    return _to_out(invoice)


@router.delete("/{invoice_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_invoice(invoice_id: int, db: Session = Depends(get_db)):
    invoice = db.get(Invoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    db.delete(invoice)
    db.commit()


@router.post("/{invoice_id}/payments", response_model=InvoiceOut, status_code=201)
def add_payment(
    invoice_id: int,
    payload: PaymentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("accounts")),
):
    invoice = _get_invoice_or_404(db, invoice_id)
    if invoice.vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=404, detail="Invoice not found")

    invoice.payments.append(
        Payment(
            amount=payload.amount,
            paid_on=payload.paid_on,
            method=payload.method,
            reference=payload.reference,
            notes=payload.notes,
            created_by=user.id,
        )
    )
    db.flush()

    subtotal = sum(l.quantity * l.unit_price for l in invoice.lines)
    total = subtotal * (1 + invoice.tax_percent / 100)
    paid_total = sum(p.amount for p in invoice.payments)
    if paid_total >= total and invoice.status != InvoiceStatus.cancelled:
        invoice.status = InvoiceStatus.paid
    elif invoice.status == InvoiceStatus.draft:
        invoice.status = InvoiceStatus.sent

    db.commit()
    db.refresh(invoice)
    return _to_out(invoice)


@router.delete("/{invoice_id}/payments/{payment_id}", response_model=InvoiceOut)
def remove_payment(
    invoice_id: int,
    payment_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_module("accounts")),
):
    invoice = _get_invoice_or_404(db, invoice_id)
    if invoice.vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(status_code=404, detail="Invoice not found")
    payment = next((p for p in invoice.payments if p.id == payment_id), None)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    invoice.payments.remove(payment)
    db.commit()
    db.refresh(invoice)
    return _to_out(invoice)
