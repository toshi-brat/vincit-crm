"""Screening-report PDF: a branded, downloadable summary of one MBBS Guide
screener run — profile, India outlook (verdict + verified cutoff trends),
matched India govt colleges, abroad options and the tailored talk-track.
Reuses the Vincit Edu Path brand language from brochure_pdf."""
from datetime import date
from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from .brochure_pdf import (
    BLUE,
    CHIP,
    GREY,
    INK,
    LIGHT,
    MARGIN,
    ORG_NAME,
    ORG_SITE,
    PAGE_H,
    PAGE_W,
    RED,
    _brand_flowable,
    _esc,
)

NAVY = colors.HexColor("#0E2A47")

VERDICT_COLORS = {
    "govt_realistic": colors.HexColor("#16A34A"),
    "borderline": colors.HexColor("#D97706"),
    "state_quota_play": colors.HexColor("#0891B2"),
    "semi_govt_play": colors.HexColor("#EA580C"),
    "abroad_plan_b": colors.HexColor("#9333EA"),
}

MAX_GOVT_ROWS = 35
MAX_ABROAD_ROWS = 20


def _styles():
    base = getSampleStyleSheet()

    def st(name, **kw):
        return ParagraphStyle(name, parent=base["Normal"], **kw)

    return {
        "title": st("title", fontName="Helvetica-Bold", fontSize=19, textColor=NAVY, leading=23),
        "subtitle": st("subtitle", fontName="Helvetica-Bold", fontSize=10.5, textColor=BLUE, leading=14),
        "h": st("h", fontName="Helvetica-Bold", fontSize=13, textColor=BLUE, spaceBefore=4, spaceAfter=5),
        "lbl": st("lbl", fontName="Helvetica-Bold", fontSize=8, textColor=RED, leading=11),
        "val": st("val", fontSize=10, textColor=INK, leading=13),
        "body": st("body", fontSize=9.5, textColor=INK, leading=13, spaceAfter=5),
        "note": st("note", fontSize=7.6, textColor=GREY, leading=10.5),
        "th": st("th", fontName="Helvetica-Bold", fontSize=8.3, textColor=colors.white, leading=10.5),
        "td": st("td", fontSize=8.3, textColor=INK, leading=10.5),
        "td_b": st("td_b", fontName="Helvetica-Bold", fontSize=8.3, textColor=BLUE, leading=10.5),
        "verdict": st("verdict", fontName="Helvetica-Bold", fontSize=11, textColor=colors.white, leading=14),
        "qa_q": st("qa_q", fontName="Helvetica-Bold", fontSize=9, textColor=NAVY, leading=12, spaceBefore=5),
        "qa_a": st("qa_a", fontSize=8.7, textColor=INK, leading=12, spaceAfter=3),
    }


def _short_name(name: str, limit: int = 62) -> str:
    """MCC institute names embed full addresses — keep the name readable."""
    n = str(name or "")
    return n if len(n) <= limit else n[:limit].rstrip(",. ") + "…"


def render_screen_report(
    payload,
    result,
    student_name: str | None = None,
    counsellor_name: str | None = None,
) -> bytes:
    buf = BytesIO()
    s = _styles()

    def on_page(canvas, doc):
        canvas.saveState()
        canvas.setFillColor(BLUE)
        canvas.rect(0, PAGE_H - 6 * mm, PAGE_W, 6 * mm, fill=1, stroke=0)
        canvas.setFillColor(RED)
        canvas.rect(0, PAGE_H - 6 * mm, PAGE_W * 0.32, 6 * mm, fill=1, stroke=0)
        canvas.setStrokeColor(RED)
        canvas.setLineWidth(0.7)
        canvas.line(MARGIN, 11 * mm, PAGE_W - MARGIN, 11 * mm)
        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(GREY)
        canvas.drawString(MARGIN, 7.5 * mm, f"{ORG_NAME}  ·  {ORG_SITE}")
        canvas.drawRightString(PAGE_W - MARGIN, 7.5 * mm, f"Page {doc.page}")
        canvas.setFont("Helvetica", 6.4)
        canvas.setFillColor(colors.HexColor("#9AA3B0"))
        canvas.drawCentredString(
            PAGE_W / 2, 4.5 * mm,
            "Based on official MCC 2025 Round-1 allotment data + verified internal records. "
            "Guidance only — closing ranks change every round and every year.",
        )
        canvas.restoreState()

    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        topMargin=14 * mm, bottomMargin=16 * mm, leftMargin=MARGIN, rightMargin=MARGIN,
        title="NEET Counselling — Screening Report",
    )
    story = []

    # Header: brand + title
    story.append(_brand_flowable(46 * mm))
    story.append(Spacer(1, 4 * mm))
    story.append(Paragraph("NEET Counselling — Screening Report", s["title"]))
    story.append(Paragraph("Personalised college outlook for this profile", s["subtitle"]))
    story.append(Spacer(1, 4 * mm))

    # Profile card
    profile_rows = []
    if student_name:
        profile_rows.append(("STUDENT", student_name))
    if payload.air is not None:
        profile_rows.append(("ALL INDIA RANK", f"{payload.air:,}"))
    est = getattr(result, "score_estimate", None)
    if payload.score is not None:
        yr = f" ({est.neet_year})" if est else ""
        profile_rows.append((f"NEET SCORE{yr}", str(payload.score)))
    if est:
        profile_rows.append(("EST. AIR", f"~{est.estimated_air:,}"))
    profile_rows.append(("CATEGORY", payload.category))
    if payload.home_state:
        profile_rows.append(("HOME STATE", payload.home_state))
    profile_rows.append(("DATE", date.today().strftime("%d %b %Y")))
    if counsellor_name:
        profile_rows.append(("COUNSELLOR", counsellor_name))
    prow = [
        Paragraph(f"{_esc(k)}<br/><font color='#111827' size=10><b>{_esc(v)}</b></font>", s["lbl"])
        for k, v in profile_rows
    ]
    # up to 4 per row
    chunks = [prow[i:i + 4] for i in range(0, len(prow), 4)]
    for chunk in chunks:
        while len(chunk) < 4:
            chunk.append(Paragraph("", s["lbl"]))
    ptbl = Table(chunks, colWidths=[(PAGE_W - 2 * MARGIN) / 4] * 4)
    ptbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), LIGHT),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#D3DCE8")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.white),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    story.append(ptbl)
    story.append(Spacer(1, 5 * mm))

    outlook = result.india_outlook
    if outlook:
        vcol = VERDICT_COLORS.get(outlook.verdict, BLUE)
        margin_line = ""
        if outlook.rank_margin is not None:
            if outlook.rank_margin >= 0:
                margin_line = f" — {outlook.rank_margin:,} ranks inside last year's {outlook.category} closing"
            else:
                margin_line = f" — {abs(outlook.rank_margin):,} ranks outside last year's {outlook.category} closing"
        vt = Table(
            [[Paragraph(f"India Government Outlook: {_esc(outlook.verdict_label)}{_esc(margin_line)}", s["verdict"])]],
            colWidths=[PAGE_W - 2 * MARGIN],
        )
        vt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), vcol),
            ("TOPPADDING", (0, 0), (-1, -1), 9),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
            ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ]))
        story.append(vt)
        story.append(Spacer(1, 5 * mm))

        # Trend tables side by side
        def trend_tbl(title, rows, note=None):
            data = [[Paragraph(title, s["th"]), Paragraph("Closing AIR", s["th"]), Paragraph("≈ Marks", s["th"])]]
            for t in rows:
                data.append([
                    Paragraph(str(t.year), s["td"]),
                    Paragraph(f"{t.closing_rank:,}", s["td_b"]),
                    Paragraph(str(t.closing_score), s["td"]),
                ])
            tb = Table(data, colWidths=[26 * mm, 30 * mm, 22 * mm], repeatRows=1)
            tb.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
                ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#D3DCE8")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ]))
            return tb

        left = trend_tbl(f"AIQ · {outlook.category}", outlook.aiq_trend)
        cells = [[left, ""]]
        if outlook.state_trend:
            right = trend_tbl(f"{payload.home_state or 'State'} · Gen", outlook.state_trend)
            cells = [[left, right]]
        side = Table(cells, colWidths=[(PAGE_W - 2 * MARGIN) / 2] * 2)
        side.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
        story.append(Paragraph("Last govt seat — verified closing trends", s["h"]))
        story.append(side)
        if outlook.state_trend_note:
            story.append(Spacer(1, 1.5 * mm))
            story.append(Paragraph(_esc(outlook.state_trend_note), s["note"]))
        story.append(Spacer(1, 4 * mm))

    # India govt matches — only when India is in scope (outlook present or matches found)
    india_in_scope = bool(result.india_outlook or result.india_govt)
    if india_in_scope:
        story.append(Paragraph("India — government college matches", s["h"]))
    if india_in_scope and not result.india_govt:
        story.append(Paragraph(
            "No verified government college matched this rank/category/state combination in the loaded data.",
            s["body"],
        ))
    elif result.india_govt:
        rows = result.india_govt[:MAX_GOVT_ROWS]
        gh = ["College", "State", "Quota", "Round", "Closing rank"]
        g = [[Paragraph(h, s["th"]) for h in gh]]
        for r in rows:
            g.append([
                Paragraph(_esc(_short_name(r.college_name)), s["td"]),
                Paragraph(_esc(r.state or "—"), s["td"]),
                Paragraph(_esc(r.quota), s["td"]),
                Paragraph(_esc(r.round_tag), s["td"]),
                Paragraph(f"{r.closing_rank:,}" if r.closing_rank else "—", s["td_b"]),
            ])
        gt = Table(g, colWidths=[74 * mm, 28 * mm, 20 * mm, 22 * mm, 28 * mm], repeatRows=1)
        gt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), BLUE),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
            ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#D3DCE8")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 4.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(gt)
        extra = len(result.india_govt) - len(rows)
        if extra > 0:
            story.append(Spacer(1, 1.5 * mm))
            story.append(Paragraph(
                f"+ {extra} more matches not shown — ask your counsellor for the full list.",
                s["note"],
            ))
    if india_in_scope:
        story.append(Spacer(1, 4 * mm))

    # Abroad matches
    if result.abroad:
        story.append(Paragraph("Abroad — matched universities from our catalogue", s["h"]))
        rows = result.abroad[:MAX_ABROAD_ROWS]
        ah = ["University", "Country", "Budget band", "FMGE rate", "Eligibility check"]
        a = [[Paragraph(h, s["th"]) for h in ah]]
        elig_label = {"meets": "Data checks out", "does_not_meet": "Fails a criterion", "verify_further": "Verify further"}
        for r in rows:
            band = "—"
            if r.budget_min_lakh or r.budget_max_lakh:
                band = f"Rs {r.budget_min_lakh or '?'}–{r.budget_max_lakh or '?'}L"
            a.append([
                Paragraph(_esc(r.name), s["td_b"]),
                Paragraph(_esc(r.country or "—"), s["td"]),
                Paragraph(band, s["td"]),
                Paragraph(_esc(r.fmge_pass_rate or "—"), s["td"]),
                Paragraph(elig_label.get(r.eligibility, r.eligibility), s["td"]),
            ])
        at = Table(a, colWidths=[62 * mm, 26 * mm, 30 * mm, 24 * mm, 30 * mm], repeatRows=1)
        at.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), BLUE),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
            ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#D3DCE8")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 4.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(at)
        extra = len(result.abroad) - len(rows)
        if extra > 0:
            story.append(Spacer(1, 1.5 * mm))
            story.append(Paragraph(f"+ {extra} more options available — ask your counsellor.", s["note"]))
        story.append(Spacer(1, 4 * mm))

    # Talk track Q&A
    if outlook and outlook.talk_track:
        story.append(Spacer(1, 2 * mm))
        rule = Table([[""]], colWidths=[PAGE_W - 2 * MARGIN], rowHeights=[0.6])
        rule.setStyle(TableStyle([("LINEBELOW", (0, 0), (-1, -1), 0.6, colors.HexColor("#D3DCE8"))]))
        story.append(rule)
        story.append(Spacer(1, 4 * mm))
        story.append(Paragraph("Your questions, answered for this profile", s["h"]))
        for t in outlook.talk_track:
            story.append(KeepTogether([
                Paragraph(f"“{_esc(t.q)}”", s["qa_q"]),
                Paragraph(_esc(t.a), s["qa_a"]),
            ]))
        story.append(Spacer(1, 6 * mm))

    # CTA
    cta = Table(
        [[Paragraph(
            f"<font size=12 color='white'><b>Next step: sit with your counsellor and lock the strategy.</b></font><br/>"
            f"<font size=9.5 color='#B7C4D6'>{ORG_NAME}"
            + (f"  ·  {_esc(counsellor_name)}" if counsellor_name else "")
            + f"  ·  {ORG_SITE}</font>",
            s["body"],
        )]],
        colWidths=[PAGE_W - 2 * MARGIN],
    )
    cta.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), NAVY),
        ("LINEBELOW", (0, 0), (-1, -1), 3, RED),
        ("TOPPADDING", (0, 0), (-1, -1), 14),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 14),
        ("LEFTPADDING", (0, 0), (-1, -1), 14),
    ]))
    story.append(cta)

    doc.build(story, onFirstPage=on_page, onLaterPages=on_page)
    return buf.getvalue()
