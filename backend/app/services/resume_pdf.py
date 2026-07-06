from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer

from ..models import Resume

NAVY = colors.HexColor("#0f172a")
GOLD = colors.HexColor("#C9A227")
GREY = colors.HexColor("#475569")


def _esc(text) -> str:
    """reportlab's Paragraph parses its text as XML — escape user data so
    raw & < > (e.g. "R&D") don't break rendering."""
    return escape(str(text or ""))


def _styles():
    base = getSampleStyleSheet()
    return {
        "name": ParagraphStyle("name", parent=base["Title"], fontSize=22, textColor=NAVY, spaceAfter=2),
        "contact": ParagraphStyle("contact", parent=base["Normal"], fontSize=9.5, textColor=GREY, spaceAfter=10),
        "section": ParagraphStyle(
            "section", parent=base["Heading2"], fontSize=12, textColor=NAVY,
            spaceBefore=12, spaceAfter=4, borderColor=GOLD,
        ),
        "role": ParagraphStyle("role", parent=base["Normal"], fontSize=10.5, textColor=NAVY, fontName="Helvetica-Bold"),
        "meta": ParagraphStyle("meta", parent=base["Normal"], fontSize=9, textColor=GREY, spaceAfter=3),
        "body": ParagraphStyle("body", parent=base["Normal"], fontSize=9.5, textColor=colors.HexColor("#1e293b"), spaceAfter=8, leading=13),
    }


def _contact_line(resume: Resume) -> str:
    parts = [_esc(p) for p in [resume.email, resume.phone, resume.location] if p]
    return " · ".join(parts)


def render_classic(resume: Resume) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        topMargin=20 * mm, bottomMargin=18 * mm, leftMargin=20 * mm, rightMargin=20 * mm,
    )
    s = _styles()
    story = []

    story.append(Paragraph(_esc(resume.full_name), s["name"]))
    contact = _contact_line(resume)
    if contact:
        story.append(Paragraph(contact, s["contact"]))
    story.append(HRFlowable(width="100%", color=GOLD, thickness=1.2, spaceAfter=8))

    if resume.summary:
        story.append(Paragraph("Summary", s["section"]))
        story.append(Paragraph(_esc(resume.summary), s["body"]))

    if resume.experience:
        story.append(Paragraph("Experience", s["section"]))
        for e in resume.experience:
            title = f"{_esc(e.get('role', ''))} — {_esc(e.get('company', ''))}".strip(" —")
            story.append(Paragraph(title, s["role"]))
            meta = " · ".join(
                p for p in [
                    _esc(e.get("location")),
                    f"{_esc(e.get('start_date', ''))} – {_esc(e.get('end_date', '')) or 'Present'}",
                ] if p
            )
            if meta:
                story.append(Paragraph(meta, s["meta"]))
            if e.get("description"):
                story.append(Paragraph(_esc(e["description"]), s["body"]))

    if resume.education:
        story.append(Paragraph("Education", s["section"]))
        for ed in resume.education:
            degree = _esc(ed.get("degree", ""))
            field = _esc(ed.get("field", ""))
            title = f"{degree} {('in ' + field) if field else ''}".strip()
            story.append(Paragraph(f"{title} — {_esc(ed.get('institution', ''))}".strip(" —"), s["role"]))
            meta = " · ".join(
                p for p in [
                    f"{_esc(ed.get('start_year', ''))} – {_esc(ed.get('end_year', ''))}".strip(" –"),
                    _esc(ed.get("score")),
                ] if p
            )
            if meta:
                story.append(Paragraph(meta, s["meta"]))

    if resume.skills:
        story.append(Paragraph("Skills", s["section"]))
        story.append(Paragraph(" · ".join(_esc(sk) for sk in resume.skills), s["body"]))

    if resume.certifications:
        story.append(Paragraph("Certifications", s["section"]))
        for c in resume.certifications:
            story.append(Paragraph(f"• {_esc(c)}", s["body"]))

    story.append(Spacer(1, 4))
    doc.build(story)
    return buf.getvalue()


STYLES = {"classic": render_classic}


def render_resume(resume: Resume, style: str = "classic") -> bytes:
    fn = STYLES.get(style, render_classic)
    return fn(resume)
