from datetime import datetime
from io import BytesIO

from docxtpl import DocxTemplate

from ..models import Lead

# Fields available inside an uploaded .docx template as {{ field_name }}.
# Keep this list in sync with build_context() below — it's shown to admins
# when they upload a template so they know what placeholders to use.
AVAILABLE_FIELDS = [
    "lead_name", "lead_email", "lead_phone", "lead_alt_phone", "lead_company",
    "lead_location", "lead_source", "lead_notes",
    "neet_score", "neet_exam_year", "preferred_countries", "budget",
    "product_name", "product_country", "product_price", "product_details",
    "assignee_name", "stage_name", "vertical_name", "today",
]


def build_context(lead: Lead) -> dict:
    return {
        "lead_name": lead.name,
        "lead_email": lead.email or "",
        "lead_phone": lead.phone or "",
        "lead_alt_phone": lead.alt_phone or "",
        "lead_company": lead.company or "",
        "lead_location": lead.location or "",
        "lead_source": lead.source or "",
        "lead_notes": lead.notes or "",
        "neet_score": lead.neet_score or "",
        "neet_exam_year": lead.neet_exam_year or "",
        "preferred_countries": lead.preferred_countries or "",
        "budget": lead.budget or "",
        "product_name": lead.product.name if lead.product else "",
        "product_country": lead.product.country if lead.product else "",
        "product_price": lead.product.price if lead.product else "",
        "product_details": lead.product.details if lead.product else "",
        "assignee_name": lead.assignee.name if lead.assignee else "",
        "stage_name": lead.stage.name if lead.stage else "",
        "vertical_name": lead.vertical.name if lead.vertical else "",
        "today": datetime.now().strftime("%d %B %Y"),
    }


def render_report(template_path: str, lead: Lead) -> bytes:
    doc = DocxTemplate(template_path)
    doc.render(build_context(lead))
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()
