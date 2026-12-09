"""Single-page A4 PDF generation using ReportLab with three professional templates and overflow detection."""

from __future__ import annotations

import io
from typing import Tuple
from xml.sax.saxutils import escape

from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.resume import Resume


def _safe(text: str) -> str:
    return escape((text or "").strip())


def _theme_palette(template_id: str) -> dict:
    if template_id == "modern":
        return {
            "primary": colors.HexColor("#0F294A"),
            "accent": colors.HexColor("#1D4ED8"),
            "muted": colors.HexColor("#475569"),
            "rule": colors.HexColor("#CBD5E1"),
            "bg_band": colors.HexColor("#EFF6FF"),
            "align": TA_LEFT,
        }
    if template_id == "minimal":
        return {
            "primary": colors.HexColor("#0F172A"),
            "accent": colors.HexColor("#334155"),
            "muted": colors.HexColor("#64748B"),
            "rule": colors.HexColor("#E2E8F0"),
            "bg_band": colors.HexColor("#F8FAFC"),
            "align": TA_LEFT,
        }
    # classic
    return {
        "primary": colors.HexColor("#1E3A5F"),
        "accent": colors.HexColor("#1E40AF"),
        "muted": colors.HexColor("#475569"),
        "rule": colors.HexColor("#94A3B8"),
        "bg_band": colors.HexColor("#F1F5F9"),
        "align": TA_CENTER,
    }


def estimate_overflow(resume: Resume) -> Tuple[bool, int, str]:
    """Quickly check whether the rendered PDF exceeds a single A4 page."""
    _, page_count = generate_resume_pdf(resume, resume.template_id or "classic")
    if page_count > 1:
        return (
            True,
            page_count,
            f"Your resume currently spans {page_count} A4 pages. Trim project descriptions or summary so it fits cleanly on 1 page.",
        )
    return False, 1, ""


def generate_resume_pdf(resume: Resume, template_id: str = "classic") -> Tuple[bytes, int]:
    """Render an A4 PDF for the given resume and return (pdf_bytes, page_count)."""
    buffer = io.BytesIO()
    palette = _theme_palette(template_id)

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title=f"{resume.label} - Resume",
    )

    base = getSampleStyleSheet()
    name_style = ParagraphStyle(
        "NameHeader",
        parent=base["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=17 if template_id != "minimal" else 16,
        leading=20,
        textColor=palette["primary"],
        alignment=palette["align"],
        spaceAfter=2,
    )
    contact_style = ParagraphStyle(
        "ContactLine",
        parent=base["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=11.5,
        textColor=palette["muted"],
        alignment=palette["align"],
        spaceAfter=4,
    )
    section_style = ParagraphStyle(
        "SectionTitle",
        parent=base["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=10,
        leading=13,
        textColor=palette["accent"],
        spaceBefore=6,
        spaceAfter=3,
    )
    item_title_style = ParagraphStyle(
        "ItemTitle",
        parent=base["Normal"],
        fontName="Helvetica-Bold",
        fontSize=9.3,
        leading=12,
        textColor=palette["primary"],
        spaceAfter=1,
    )
    body_style = ParagraphStyle(
        "BodyCopy",
        parent=base["Normal"],
        fontName="Helvetica",
        fontSize=8.8,
        leading=11.8,
        textColor=colors.HexColor("#1E293B"),
        spaceAfter=2.5,
    )
    meta_style = ParagraphStyle(
        "MetaCopy",
        parent=base["Normal"],
        fontName="Helvetica-Oblique",
        fontSize=8.3,
        leading=11,
        textColor=palette["muted"],
        spaceAfter=2,
    )

    story = []
    pd = resume.personal_details
    full_name = _safe(pd.full_name) if pd and pd.full_name else _safe(resume.label)

    story.append(Paragraph(full_name, name_style))

    contact_parts = []
    if pd:
        location = ", ".join([p for p in [pd.city, pd.country] if p])
        if location:
            contact_parts.append(_safe(location))
        if pd.email:
            contact_parts.append(_safe(pd.email))
        if pd.phone:
            contact_parts.append(_safe(pd.phone))
    if contact_parts:
        story.append(Paragraph("  |  ".join(contact_parts), contact_style))

    link_parts = []
    if pd:
        if pd.linkedin_url:
            link_parts.append(f"LinkedIn: {_safe(pd.linkedin_url)}")
        if pd.github_url:
            link_parts.append(f"GitHub: {_safe(pd.github_url)}")
        if pd.portfolio_url:
            link_parts.append(f"Portfolio: {_safe(pd.portfolio_url)}")
    if link_parts:
        story.append(Paragraph("  |  ".join(link_parts), contact_style))

    story.append(HRFlowable(width="100%", thickness=1.1, color=palette["accent"], spaceBefore=2, spaceAfter=4))

    # Summary
    if resume.summary and resume.summary.strip():
        story.append(Paragraph("PROFESSIONAL SUMMARY", section_style))
        story.append(Paragraph(_safe(resume.summary), body_style))

    # Education
    if resume.education:
        story.append(Paragraph("EDUCATION", section_style))
        for edu in resume.education:
            end_label = "Present" if edu.is_current and not edu.end_year else str(edu.end_year or "Present")
            years = f"{edu.start_year} – {end_label}"
            degree_line = _safe(edu.degree)
            if edu.field_of_study:
                degree_line += f" in {_safe(edu.field_of_study)}"

            row = Table(
                [
                    [
                        Paragraph(f"<b>{_safe(edu.institution)}</b>", item_title_style),
                        Paragraph(f"<font color='#475569'>{_safe(years)}</font>", ParagraphStyle("R", parent=body_style, alignment=2)),
                    ]
                ],
                colWidths=[138 * mm, 44 * mm],
            )
            row.setStyle(
                TableStyle(
                    [
                        ("LEFTPADDING", (0, 0), (-1, -1), 0),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                        ("TOPPADDING", (0, 0), (-1, -1), 0),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
                    ]
                )
            )
            story.append(row)
            story.append(Paragraph(degree_line, body_style))

    # Projects
    if resume.projects:
        story.append(Paragraph("PROJECTS", section_style))
        for proj in resume.projects:
            title_line = f"<b>{_safe(proj.title)}</b>"
            if proj.tools:
                title_line += f"  <font color='#475569'>| {_safe(proj.tools)}</font>"
            story.append(Paragraph(title_line, item_title_style))
            if proj.description:
                story.append(Paragraph(f"• {_safe(proj.description)}", body_style))
            if proj.contribution:
                story.append(Paragraph(f"• <b>Contribution:</b> {_safe(proj.contribution)}", body_style))
            if proj.project_url:
                story.append(Paragraph(f"Link: {_safe(proj.project_url)}", meta_style))
            story.append(Spacer(1, 2))

    # Optional Experience
    if resume.experiences:
        story.append(Paragraph("EXPERIENCE", section_style))
        for exp in resume.experiences:
            dates = f"{exp.start_date} – {'Present' if exp.is_current else exp.end_date}".strip(" –")
            header = f"<b>{_safe(exp.role)}</b> — {_safe(exp.organization)}"
            if dates:
                header += f" <font color='#475569'>({_safe(dates)})</font>"
            story.append(Paragraph(header, item_title_style))
            if exp.description:
                story.append(Paragraph(f"• {_safe(exp.description)}", body_style))

    # Evidence-Backed Technical Skills
    if resume.skills:
        story.append(Paragraph("TECHNICAL SKILLS (EVIDENCE-BACKED)", section_style))
        for skill in resume.skills:
            line = f"<b>{_safe(skill.name)}:</b> {_safe(skill.evidence)}"
            if skill.related_item:
                line += f" <font color='#475569'>[{_safe(skill.related_item)}]</font>"
            story.append(Paragraph(f"• {line}", body_style))

    def _draw_brand_footer(canvas_obj, _doc) -> None:
        canvas_obj.saveState()
        canvas_obj.setFont("Helvetica", 7)
        canvas_obj.setFillColor(colors.HexColor("#94A3B8"))
        canvas_obj.drawRightString(
            A4[0] - 14 * mm,
            7 * mm,
            "ASCEND AI  •  Your Career. Your Next Chapter.",
        )
        canvas_obj.restoreState()

    doc.build(story, onFirstPage=_draw_brand_footer, onLaterPages=_draw_brand_footer)
    pdf_bytes = buffer.getvalue()
    reader = PdfReader(io.BytesIO(pdf_bytes))
    return pdf_bytes, len(reader.pages)
