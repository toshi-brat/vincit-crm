"""Custom student brochure: a branded, magazine-style PDF comparing a hand-picked
set of MBBS-abroad colleges from the product catalogue. Brand: Vincit Edu Path
(red / blue, matching the logo). Falls back to a drawn wordmark if no logo asset
is present at app/services/assets/logo.png."""
import os
import unicodedata
from datetime import date
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Flowable,
    Image,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from ..models import Product
from .files import product_image_path

# ---- Brand (matches the Vincit Edu Path logo) ----
RED = colors.HexColor("#C8102E")
BLUE = colors.HexColor("#1B6FB8")
CYAN = colors.HexColor("#29ABE2")
INK = colors.HexColor("#111827")
GREY = colors.HexColor("#5B6472")
LIGHT = colors.HexColor("#F3F6FA")
CHIP = colors.HexColor("#EAF2FB")
CREAM = colors.HexColor("#FBF4F5")

PAGE_W, PAGE_H = A4
MARGIN = 16 * mm
LOGO_PATH = os.path.join(os.path.dirname(__file__), "assets", "logo.png")

RUPEE = "Rs "
CUR_SYMBOL = {"USD": "$", "EUR": "€", "RUB": "RUB ", "INR": RUPEE}
INR_RATE = {"USD": 90, "EUR": 98, "RUB": 1.05, "INR": 1}
_SYMBOL_FIX = {"₹": RUPEE, "₽": "RUB "}

ORG_NAME = "Vincit Edu Path"
ORG_SITE = "vincitedupath.com"


def _clean(t) -> str:
    s = str(t if t is not None else "")
    for k, v in _SYMBOL_FIX.items():
        s = s.replace(k, v)
    out = []
    for ch in s:
        if ord(ch) > 127 and unicodedata.category(ch).startswith("L"):
            folded = "".join(
                c for c in unicodedata.normalize("NFKD", ch) if not unicodedata.combining(c)
            )
            out.append(folded if folded.isascii() and folded else ch)
        else:
            out.append(ch)
    return "".join(out)


def _esc(t) -> str:
    return escape(_clean(t))


def _money(amount, cur) -> str:
    if amount is None:
        return "—"
    sym = CUR_SYMBOL.get(cur, cur + " ")
    return f"{sym}{amount:,}"


def _to_inr_lakh(amount, cur):
    if amount is None:
        return None
    return amount * INR_RATE.get(cur, 1) / 100000.0


def _course_years(p: Product) -> int:
    if p.duration_months:
        return max(1, round(p.duration_months / 12))
    return 6


def _year_one(p: Product):
    vals = [v for v in [p.tuition_fee, p.mess_fee, p.hostel_fee, p.otc_fee,
                        p.counselling_fee, p.trc_fee, p.fmge_exam_fee] if v]
    return sum(vals) if vals else None


def _full_course(p: Product):
    years = _course_years(p)
    recurring = sum(v for v in [p.tuition_fee, p.mess_fee, p.hostel_fee, p.fmge_exam_fee] if v)
    one_time = sum(v for v in [p.otc_fee, p.counselling_fee, p.trc_fee] if v)
    return (recurring * years + one_time) or None


# ---- Drawn logo wordmark (used when no logo.png asset is present) ----
class Wordmark(Flowable):
    """A compact 'Vincit Edu Path' mark: red swoosh + black 'Vincit' + blue 'Edu Path'."""

    def __init__(self, width=70 * mm, height=16 * mm, on_dark=False):
        super().__init__()
        self.width = width
        self.height = height
        self.on_dark = on_dark

    def draw(self):
        c = self.canv
        h = self.height
        title_col = colors.white if self.on_dark else INK
        # red swoosh over the V
        c.setStrokeColor(RED)
        c.setLineWidth(2.6)
        c.setLineCap(1)
        p = c.beginPath()
        p.moveTo(1.5 * mm, h * 0.30)
        p.curveTo(3 * mm, h * 1.05, 12 * mm, h * 1.15, 17 * mm, h * 0.78)
        c.drawPath(p, stroke=1, fill=0)
        # wordmark
        c.setFillColor(title_col)
        c.setFont("Helvetica-Bold", 15)
        c.drawString(2.2 * mm, h * 0.28, "Vincit")
        c.setFillColor(CYAN if self.on_dark else BLUE)
        c.setFont("Helvetica-Bold", 8.5)
        c.drawString(2.6 * mm, h * 0.02, "Edu Path")


def _product_img(p: Product, kind: str, max_w: float, max_h: float):
    """Aspect-fit reportlab Image for a product's uploaded logo/photo, or None.
    Missing files (e.g. volume wiped) degrade silently — brochure still renders."""
    name = p.logo_path if kind == "logo" else p.photo_path
    if not name:
        return None
    try:
        path = product_image_path(name)
        if not path.exists():
            return None
        img = Image(str(path))
        iw, ih = float(img.imageWidth), float(img.imageHeight)
        if iw <= 0 or ih <= 0:
            return None
        scale = min(max_w / iw, max_h / ih)
        img.drawWidth = iw * scale
        img.drawHeight = ih * scale
        return img
    except Exception:  # noqa: BLE001
        return None


def _brand_flowable(width, on_dark=False):
    """Real logo image if bundled, else the drawn wordmark."""
    if os.path.exists(LOGO_PATH):
        try:
            img = Image(LOGO_PATH)
            ratio = img.imageHeight / float(img.imageWidth)
            img.drawWidth = width
            img.drawHeight = width * ratio
            return img
        except Exception:  # noqa: BLE001
            pass
    return Wordmark(width=width, on_dark=on_dark)


def _styles():
    base = getSampleStyleSheet()
    def st(name, **kw):
        return ParagraphStyle(name, parent=base["Normal"], **kw)
    return {
        "hero": st("hero", fontName="Helvetica-Bold", fontSize=30, textColor=colors.white, leading=33),
        "hero_sub": st("hero_sub", fontName="Helvetica-Bold", fontSize=12.5, textColor=CYAN, leading=16),
        "cover_meta": st("cover_meta", fontSize=10.5, textColor=INK, leading=16),
        "cover_meta_lbl": st("cover_meta_lbl", fontName="Helvetica-Bold", fontSize=9, textColor=RED, leading=13),
        "h": st("h", fontName="Helvetica-Bold", fontSize=15, textColor=BLUE, spaceBefore=2, spaceAfter=6),
        "college": st("college", fontName="Helvetica-Bold", fontSize=17, textColor=colors.white, leading=20),
        "college_loc": st("college_loc", fontName="Helvetica-Bold", fontSize=9.5, textColor=CYAN, leading=13),
        "tagline": st("tagline", fontName="Helvetica-Oblique", fontSize=10.5, textColor=INK, leading=14, spaceAfter=6),
        "meta": st("meta", fontSize=9, textColor=GREY, leading=13),
        "chip": st("chip", fontSize=8.5, textColor=BLUE, leading=11),
        "chip_dark": st("chip_dark", fontSize=7.6, textColor=colors.white, leading=10, alignment=1),
        "body": st("body", fontSize=9.5, textColor=INK, leading=13, spaceAfter=5),
        "note": st("note", fontSize=7.6, textColor=GREY, leading=10.5),
        "th": st("th", fontName="Helvetica-Bold", fontSize=8.5, textColor=colors.white, leading=11),
        "td": st("td", fontSize=8.7, textColor=INK, leading=11),
        "td_b": st("td_b", fontName="Helvetica-Bold", fontSize=8.7, textColor=BLUE, leading=11),
    }


def _chips(items, s):
    """Feature highlights as a soft-blue chip grid (2 columns)."""
    if not items:
        return None
    cells = [Paragraph("✓ " + _esc(x), s["chip"]) for x in items]
    if len(cells) % 2:
        cells.append(Paragraph("", s["chip"]))
    rows = [cells[i:i + 2] for i in range(0, len(cells), 2)]
    w = (PAGE_W - 2 * MARGIN) / 2
    t = Table(rows, colWidths=[w, w])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CHIP),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#D3E2F3")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.white),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    return t


JOURNEY = [
    "Register & shortlist",
    "Interview / offer",
    "Admission letter",
    "Ministry approval & invitation",
    "Visa stamping",
    "Fly to campus",
]
SUPPORT = [
    "College shortlisting & admission letter",
    "Document translation, apostille & legalization",
    "Invitation letter & ministry approval",
    "End-to-end visa filing",
    "Airport pickup & hostel settlement",
    "SIM, bank account & forex assistance",
    "FMGE / licensing exam guidance",
    "On-ground support through the course",
]


def _journey_strip(s):
    """Compact 6-step admission-journey bar for the bottom of each college page."""
    cells = [
        Paragraph(f"<font color='#FF6B7A'><b>{i + 1}</b></font><br/>{_esc(step)}", s["chip_dark"])
        for i, step in enumerate(JOURNEY)
    ]
    t = Table([cells], colWidths=[(PAGE_W - 2 * MARGIN) / len(JOURNEY)] * len(JOURNEY))
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0E2A47")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#254060")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t


def render_brochure(products, student_name=None, counsellor_name=None, phone=None,
                    org_name=ORG_NAME):
    buf = BytesIO()
    s = _styles()

    def on_page(canvas, doc):
        # top accent bar + footer on every page (except cover draws its own)
        canvas.saveState()
        if doc.page > 1:
            canvas.setFillColor(BLUE)
            canvas.rect(0, PAGE_H - 6 * mm, PAGE_W, 6 * mm, fill=1, stroke=0)
            canvas.setFillColor(RED)
            canvas.rect(0, PAGE_H - 6 * mm, PAGE_W * 0.32, 6 * mm, fill=1, stroke=0)
        # footer
        canvas.setStrokeColor(RED)
        canvas.setLineWidth(0.7)
        canvas.line(MARGIN, 11 * mm, PAGE_W - MARGIN, 11 * mm)
        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(GREY)
        foot = f"{org_name}  ·  {ORG_SITE}"
        if phone:
            foot += f"  ·  {_clean(phone)}"
        canvas.drawString(MARGIN, 7.5 * mm, foot)
        canvas.drawRightString(PAGE_W - MARGIN, 7.5 * mm, f"Page {doc.page}")
        canvas.setFont("Helvetica", 6.4)
        canvas.setFillColor(colors.HexColor("#9AA3B0"))
        canvas.drawCentredString(PAGE_W / 2, 4.5 * mm,
                                 "Indicative fee estimates for the 2026 session — confirm current fees before payment.")
        canvas.restoreState()

    def cover(canvas, doc):
        canvas.saveState()
        # top hero band (navy-blue) with red wedge
        band_h = 92 * mm
        canvas.setFillColor(colors.HexColor("#0E2A47"))
        canvas.rect(0, PAGE_H - band_h, PAGE_W, band_h, fill=1, stroke=0)
        canvas.setFillColor(RED)
        p = canvas.beginPath()
        p.moveTo(PAGE_W, PAGE_H - band_h)
        p.lineTo(PAGE_W, PAGE_H - band_h + 26 * mm)
        p.lineTo(PAGE_W - 46 * mm, PAGE_H - band_h)
        p.close()
        canvas.drawPath(p, fill=1, stroke=0)
        canvas.setFillColor(CYAN)
        canvas.rect(0, PAGE_H - band_h - 2.5 * mm, PAGE_W, 2.5 * mm, fill=1, stroke=0)
        # footer band
        canvas.setFillColor(colors.HexColor("#0E2A47"))
        canvas.rect(0, 0, PAGE_W, 20 * mm, fill=1, stroke=0)
        canvas.setFillColor(RED)
        canvas.rect(0, 20 * mm, PAGE_W, 1.6 * mm, fill=1, stroke=0)
        canvas.setFillColor(colors.white)
        canvas.setFont("Helvetica-Bold", 9)
        canvas.drawString(MARGIN, 12.5 * mm, org_name)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#B7C4D6"))
        contact = ORG_SITE + ("   ·   " + _clean(phone) if phone else "")
        canvas.drawString(MARGIN, 7.5 * mm, contact)
        canvas.restoreState()

    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        topMargin=MARGIN, bottomMargin=16 * mm, leftMargin=MARGIN, rightMargin=MARGIN,
        title="MBBS Abroad — College Shortlist",
    )
    story = []

    # ---- Cover content (sits over the hero band drawn in cover()) ----
    story.append(Spacer(1, 6 * mm))
    story.append(_brand_flowable(64 * mm, on_dark=True))
    story.append(Spacer(1, 12 * mm))
    story.append(Paragraph("MBBS Abroad", s["hero"]))
    story.append(Paragraph("Personalised College Shortlist", s["hero_sub"]))
    story.append(Spacer(1, 30 * mm))

    # student / date / counsellor card
    meta_rows = []
    if student_name:
        meta_rows.append([Paragraph("PREPARED FOR", s["cover_meta_lbl"]),
                          Paragraph(f"<b>{_esc(student_name)}</b>", s["cover_meta"])])
    meta_rows.append([Paragraph("DATE", s["cover_meta_lbl"]),
                      Paragraph(date.today().strftime("%d %b %Y"), s["cover_meta"])])
    if counsellor_name:
        meta_rows.append([Paragraph("COUNSELLOR", s["cover_meta_lbl"]),
                          Paragraph(_esc(counsellor_name), s["cover_meta"])])
    if phone:
        meta_rows.append([Paragraph("CONTACT", s["cover_meta_lbl"]),
                          Paragraph(_esc(phone), s["cover_meta"])])
    mt = Table(meta_rows, colWidths=[34 * mm, PAGE_W - 2 * MARGIN - 34 * mm])
    mt.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LINEBELOW", (0, 0), (-1, -2), 0.4, colors.HexColor("#E5E9F0")),
    ]))
    story.append(mt)
    story.append(Spacer(1, 8 * mm))
    uni_word = "university" if len(products) == 1 else "universities"
    story.append(Paragraph(
        f"A curated shortlist of <b>{len(products)}</b> {uni_word} matched to the student's "
        "profile — fees, recognition and highlights side by side, with indicative INR estimates.",
        s["body"],
    ))

    # ---- Comparison table ----
    story.append(PageBreak())
    story.append(Paragraph("At-a-glance comparison", s["h"]))
    header = ["University", "Country", "Tuition / yr", "Hostel / yr", "Year-1 total", "Approx. full course"]
    data = [[Paragraph(h, s["th"]) for h in header]]
    for p in products:
        cur = p.fee_currency or "USD"
        y1, full = _year_one(p), _full_course(p)
        y1_inr, full_inr = _to_inr_lakh(y1, cur), _to_inr_lakh(full, cur)
        y1_txt = _money(y1, cur) + (f"<br/><font size=7 color='#5B6472'>~ Rs {y1_inr:.1f}L</font>" if y1_inr else "")
        full_txt = _money(full, cur) + (f"<br/><font size=7 color='#5B6472'>~ Rs {full_inr:.1f}L</font>" if full_inr else "")
        data.append([
            Paragraph(_esc(p.name), s["td_b"]),
            Paragraph(_esc(p.country), s["td"]),
            Paragraph(_money(p.tuition_fee, cur), s["td"]),
            Paragraph(_money(p.hostel_fee, cur), s["td"]),
            Paragraph(y1_txt, s["td"]),
            Paragraph(full_txt, s["td"]),
        ])
    tbl = Table(data, colWidths=[44 * mm, 22 * mm, 24 * mm, 22 * mm, 27 * mm, 33 * mm], repeatRows=1)
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BLUE),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#D3DCE8")),
        ("LINEAFTER", (0, 0), (-2, -1), 0.4, colors.HexColor("#E5E9F0")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 4 * mm))
    story.append(Paragraph(
        "~ Rs estimates are indicative only (USD Rs 90 / EUR Rs 98 / RUB Rs 1.05) — actual INR depends on "
        "the rate at payment. 'Approx. full course' = recurring fees × course years + one-time charges "
        "(excludes airfare, personal expenses, and any extra charges noted per college).",
        s["note"],
    ))

    # ---- Cost planning: recurring vs one-time, per college ----
    story.append(Spacer(1, 7 * mm))
    story.append(Paragraph("Cost planning — where the money goes", s["h"]))
    cp_header = ["University", "Recurring / year", "One-time (paid once)", "Year-1 outflow", "Full course"]
    cp = [[Paragraph(h, s["th"]) for h in cp_header]]
    for p in products:
        cur = p.fee_currency or "USD"
        recurring = sum(v for v in [p.tuition_fee, p.mess_fee, p.hostel_fee, p.fmge_exam_fee] if v) or None
        one_time = sum(v for v in [p.otc_fee, p.counselling_fee, p.trc_fee] if v) or None
        y1, full = _year_one(p), _full_course(p)
        rec_inr = _to_inr_lakh(recurring, cur)
        rec_txt = _money(recurring, cur) + (f"<br/><font size=7 color='#5B6472'>~ Rs {rec_inr:.1f}L/yr</font>" if rec_inr else "")
        cp.append([
            Paragraph(_esc(p.name), s["td_b"]),
            Paragraph(rec_txt, s["td"]),
            Paragraph(_money(one_time, cur), s["td"]),
            Paragraph(_money(y1, cur), s["td"]),
            Paragraph(_money(full, cur), s["td"]),
        ])
    cp_tbl = Table(cp, colWidths=[52 * mm, 32 * mm, 32 * mm, 28 * mm, 28 * mm], repeatRows=1)
    cp_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0E2A47")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#D3DCE8")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(cp_tbl)
    story.append(Spacer(1, 2.5 * mm))
    story.append(Paragraph(
        "Recurring = tuition + hostel + mess (+ FMGE fee where listed) each year. One-time = OTC, "
        "counselling and residence-card charges in the first year only.",
        s["note"],
    ))

    # ---- Payment timeline strip ----
    story.append(Spacer(1, 7 * mm))
    story.append(Paragraph("When do payments typically happen?", s["h"]))
    pay_steps = [
        ("1", "Registration", "booking amount"),
        ("2", "Admission letter", "seat confirmation (3–4 day window)"),
        ("3", "Ministry approval", "processing balance"),
        ("4", "Visa received", "remaining package"),
        ("5", "At university", "tuition & hostel per fee card"),
    ]
    pcells = [
        Paragraph(
            f"<font color='#FF6B7A'><b>{n}</b></font><br/><b>{t}</b><br/><font size=7>{d}</font>",
            s["chip_dark"],
        )
        for n, t, d in pay_steps
    ]
    ptbl = Table([pcells], colWidths=[(PAGE_W - 2 * MARGIN) / len(pcells)] * len(pcells))
    ptbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0E2A47")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#254060")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(ptbl)
    story.append(Spacer(1, 2.5 * mm))
    story.append(Paragraph(
        "Exact stage-wise amounts vary by university and are confirmed on the official fee card "
        "before any payment. Typically NOT included anywhere: airfare, pocket money, insurance/visa "
        "renewals unless stated, and food where no mess is bundled.",
        s["note"],
    ))

    # ---- Per-college detail ----
    for p in products:
        cur = p.fee_currency or "USD"
        story.append(PageBreak())
        block = []

        # college header banner (logo chip on the left when one is uploaded)
        loc = " · ".join(x for x in [p.city, p.country] if x)
        name_rows = [[Paragraph(_esc(p.name), s["college"])]]
        if loc:
            name_rows.append([Paragraph(_esc(loc), s["college_loc"])])
        name_tbl = Table(name_rows, colWidths=[None])
        name_tbl.setStyle(TableStyle([
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 1),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
        ]))
        logo = _product_img(p, "logo", 24 * mm, 16 * mm)
        if logo is not None:
            head_tbl = Table(
                [[logo, name_tbl]],
                colWidths=[32 * mm, PAGE_W - 2 * MARGIN - 32 * mm],
            )
            head_tbl.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0E2A47")),
                ("BACKGROUND", (0, 0), (0, -1), colors.white),  # white logo chip
                ("LINEAFTER", (0, 0), (0, -1), 1.5, RED),
                ("ALIGN", (0, 0), (0, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ("LINEBELOW", (0, -1), (-1, -1), 2.2, RED),
            ]))
        else:
            head_tbl = Table(name_rows, colWidths=[PAGE_W - 2 * MARGIN])
            head_tbl.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0E2A47")),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (0, 0), 9),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 9),
                ("LINEBELOW", (0, -1), (-1, -1), 2.2, RED),
            ]))
        block.append(head_tbl)

        # campus photo strip under the banner — the "brochure" feel
        photo = _product_img(p, "photo", PAGE_W - 2 * MARGIN, 52 * mm)
        if photo is not None:
            photo_tbl = Table([[photo]], colWidths=[PAGE_W - 2 * MARGIN])
            photo_tbl.setStyle(TableStyle([
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("BACKGROUND", (0, 0), (-1, -1), LIGHT),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
                ("LINEBELOW", (0, -1), (-1, -1), 0.75, colors.HexColor("#D3DCE8")),
            ]))
            block.append(photo_tbl)
        block.append(Spacer(1, 5 * mm))

        if p.tagline:
            block.append(Paragraph(_esc(p.tagline), s["tagline"]))

        meta_bits = []
        if p.duration_months:
            meta_bits.append(f"<b>Duration:</b> ~{_course_years(p)} yrs")
        if p.medium:
            meta_bits.append(f"<b>Medium:</b> {_esc(p.medium)}")
        if p.recognised_by:
            meta_bits.append(f"<b>Recognised:</b> {_esc(p.recognised_by)}")
        if meta_bits:
            block.append(Paragraph(" &nbsp;&nbsp;|&nbsp;&nbsp; ".join(meta_bits), s["meta"]))
            block.append(Spacer(1, 4 * mm))

        # highlights chips
        hl = [x for x in (p.highlights or "").split("\n") if x.strip()]
        chips = _chips(hl, s)
        if chips is not None:
            block.append(Paragraph("Why this university", s["td_b"]))
            block.append(Spacer(1, 2 * mm))
            block.append(chips)
            block.append(Spacer(1, 5 * mm))
        story.append(KeepTogether(block))

        # fee breakdown table
        story.append(Paragraph("Fee breakdown", s["td_b"]))
        story.append(Spacer(1, 2 * mm))
        rows = [[Paragraph("Fee head", s["th"]), Paragraph("Amount", s["th"]), Paragraph("Frequency", s["th"])]]
        for label, amt, freq in [
            ("Tuition fee", p.tuition_fee, "per year"),
            ("Hostel fee", p.hostel_fee, "per year"),
            ("Mess fee", p.mess_fee, "per year"),
            ("One-time charges (OTC)", p.otc_fee, "one-time"),
            ("Counselling fee", p.counselling_fee, "one-time"),
            ("TRC (residence card)", p.trc_fee, "one-time"),
            ("FMGE exam fee", p.fmge_exam_fee, "per year"),
        ]:
            if amt:
                rows.append([Paragraph(_esc(label), s["td"]), Paragraph(_money(amt, cur), s["td_b"]),
                            Paragraph(freq, s["td"])])
        y1, full = _year_one(p), _full_course(p)
        rows.append([Paragraph("Year-1 total (est.)", s["td_b"]), Paragraph(_money(y1, cur), s["td_b"]), Paragraph("", s["td"])])
        rows.append([Paragraph(f"Full-course total (est., ~{_course_years(p)} yr)", s["td_b"]),
                     Paragraph(_money(full, cur), s["td_b"]), Paragraph("", s["td"])])
        ftbl = Table(rows, colWidths=[86 * mm, 50 * mm, 42 * mm], repeatRows=1)
        ftbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), BLUE),
            ("ROWBACKGROUNDS", (0, 1), (-1, -3), [colors.white, LIGHT]),
            ("BACKGROUND", (0, -2), (-1, -1), CREAM),
            ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#D3DCE8")),
            ("LINEABOVE", (0, -2), (-1, -2), 1, RED),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 5.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5.5),
            ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ]))
        story.append(ftbl)

        y1_inr, full_inr = _to_inr_lakh(y1, cur), _to_inr_lakh(full, cur)
        if y1_inr or full_inr:
            bits = []
            if y1_inr:
                bits.append(f"Year-1 ~ Rs {y1_inr:.1f} lakh")
            if full_inr:
                bits.append(f"full course ~ Rs {full_inr:.1f} lakh")
            story.append(Spacer(1, 3 * mm))
            story.append(Paragraph(
                f"<b>Indicative INR:</b> {' · '.join(bits)}  (at 1 {cur} = Rs {INR_RATE.get(cur, 1)}).",
                s["meta"],
            ))

        if p.details:
            story.append(Spacer(1, 3 * mm))
            story.append(Paragraph("Notes", s["td_b"]))
            story.append(Paragraph(_esc(p.details), s["note"]))

        # admission-journey strip pinned near the bottom of the college page
        story.append(Spacer(1, 6 * mm))
        story.append(Paragraph("Your admission journey", s["td_b"]))
        story.append(Spacer(1, 2 * mm))
        story.append(_journey_strip(s))

    # ---- Closing page: how we support you + next steps + CTA ----
    story.append(PageBreak())
    story.append(Paragraph("How we support you — start to finish", s["h"]))
    story.append(Spacer(1, 2 * mm))
    sup_cells = [Paragraph("✓ " + _esc(x), s["chip"]) for x in SUPPORT]
    if len(sup_cells) % 2:
        sup_cells.append(Paragraph("", s["chip"]))
    sup_rows = [sup_cells[i:i + 2] for i in range(0, len(sup_cells), 2)]
    w = (PAGE_W - 2 * MARGIN) / 2
    sup_tbl = Table(sup_rows, colWidths=[w, w])
    sup_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CHIP),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#D3E2F3")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.white),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    story.append(sup_tbl)

    story.append(Spacer(1, 8 * mm))
    story.append(Paragraph("Next steps", s["h"]))
    for i, step in enumerate([
        "Pick your preferred university from this shortlist.",
        "Share your NEET scorecard, 10th/12th marksheets and passport (or Aadhaar).",
        "We issue the admission letter and begin document processing.",
        "Complete the visa and pre-departure formalities with our team.",
    ], 1):
        story.append(Paragraph(
            f"<font color='#1B6FB8'><b>{i}.</b></font>&nbsp;&nbsp;{_esc(step)}", s["body"]))

    story.append(Spacer(1, 10 * mm))
    cta = [[Paragraph(
        f"<font size=13 color='white'><b>Ready to begin? Talk to your counsellor.</b></font><br/>"
        f"<font size=10 color='#B7C4D6'>{org_name}"
        + (f"  ·  {_esc(counsellor_name)}" if counsellor_name else "")
        + (f"  ·  {_esc(phone)}" if phone else "")
        + f"  ·  {ORG_SITE}</font>",
        s["body"])]]
    cta_tbl = Table(cta, colWidths=[PAGE_W - 2 * MARGIN])
    cta_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0E2A47")),
        ("LINEBELOW", (0, 0), (-1, -1), 3, RED),
        ("TOPPADDING", (0, 0), (-1, -1), 16),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 16),
        ("LEFTPADDING", (0, 0), (-1, -1), 16),
    ]))
    story.append(cta_tbl)

    doc.build(story, onFirstPage=cover, onLaterPages=on_page)
    return buf.getvalue()
