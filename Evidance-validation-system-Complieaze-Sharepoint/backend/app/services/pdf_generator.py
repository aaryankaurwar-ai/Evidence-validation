import io
from datetime import datetime
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm, mm
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, HRFlowable, KeepTogether
)
from reportlab.platypus.flowables import HRFlowable


PRIMARY = colors.HexColor('#1B4B8A')
SUCCESS = colors.HexColor('#16A34A')
WARNING = colors.HexColor('#D97706')
DANGER = colors.HexColor('#DC2626')
NEUTRAL = colors.HexColor('#6B7280')
LIGHT_BLUE = colors.HexColor('#EFF6FF')
LIGHT_GRAY = colors.HexColor('#F8FAFC')
BORDER = colors.HexColor('#E2E8F0')


STATUS_COLORS = {
    'matched': SUCCESS,
    'partial_match': WARNING,
    'mismatched': DANGER,
    'skipped': NEUTRAL,
    'error': NEUTRAL,
    'pending': NEUTRAL,
}

STATUS_LABELS = {
    'matched': 'MATCHED',
    'partial_match': 'PARTIAL MATCH',
    'mismatched': 'MISMATCHED',
    'skipped': 'SKIPPED',
    'error': 'ERROR',
    'pending': 'PENDING',
}


def generate_pdf_report(session, rows) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        topMargin=2*cm,
        bottomMargin=2*cm,
        leftMargin=2*cm,
        rightMargin=2*cm,
    )

    styles = getSampleStyleSheet()
    story = []

    # Cover page
    story.extend(_build_cover_page(session, styles))
    story.append(PageBreak())

    # Executive Summary
    story.extend(_build_executive_summary(session, rows, styles))
    story.append(PageBreak())

    # Detailed findings
    story.extend(_build_detailed_findings(rows, styles))

    def add_footer(canvas, doc):
        canvas.saveState()
        generated = datetime.now().strftime('%d %b %Y %H:%M')
        footer_text = f"EVS — Confidential  |  Generated: {generated}"
        page_text = f"Page {doc.page}"

        canvas.setFont('Helvetica', 8)
        canvas.setFillColor(colors.HexColor('#64748B'))

        page_width = A4[0]
        canvas.drawString(2*cm, 1.2*cm, footer_text)
        canvas.drawRightString(page_width - 2*cm, 1.2*cm, page_text)

        canvas.setStrokeColor(BORDER)
        canvas.setLineWidth(0.5)
        canvas.line(2*cm, 1.5*cm, page_width - 2*cm, 1.5*cm)
        canvas.restoreState()

    doc.build(story, onFirstPage=add_footer, onLaterPages=add_footer)
    return buffer.getvalue()


def _build_cover_page(session, styles):
    elements = []

    cover_style = ParagraphStyle(
        'CoverTitle',
        fontSize=28,
        textColor=colors.white,
        alignment=TA_CENTER,
        fontName='Helvetica-Bold',
        spaceAfter=8,
    )
    cover_sub = ParagraphStyle(
        'CoverSub',
        fontSize=14,
        textColor=colors.HexColor('#CBD5E1'),
        alignment=TA_CENTER,
        fontName='Helvetica',
    )

    # Blue header band using a table
    header_data = [[
        Paragraph('EVIDENCE VALIDATION REPORT', cover_style),
    ]]
    header_table = Table(header_data, colWidths=[17*cm])
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), PRIMARY),
        ('TOPPADDING', (0, 0), (-1, -1), 40),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 40),
        ('LEFTPADDING', (0, 0), (-1, -1), 20),
        ('RIGHTPADDING', (0, 0), (-1, -1), 20),
        ('ROWBACKGROUNDS', (0, 0), (-1, -1), [PRIMARY]),
    ]))
    elements.append(header_table)
    elements.append(Spacer(1, 2*cm))

    sub_style = ParagraphStyle('Sub', fontSize=13, textColor=colors.HexColor('#1E293B'),
                                alignment=TA_CENTER, fontName='Helvetica')
    label_style = ParagraphStyle('Label', fontSize=10, textColor=colors.HexColor('#64748B'),
                                  alignment=TA_CENTER, fontName='Helvetica', spaceAfter=4)
    value_style = ParagraphStyle('Value', fontSize=12, textColor=colors.HexColor('#1E293B'),
                                  alignment=TA_CENTER, fontName='Helvetica-Bold', spaceAfter=12)

    elements.append(Paragraph('Audit Evidence Validation System', sub_style))
    elements.append(Spacer(1, 1.5*cm))

    date_str = datetime.now().strftime('%d %B %Y')
    user_name = session.user.name if session.user else 'Unknown'

    info_data = [
        ['File', session.original_filename],
        ['Prepared by', user_name],
        ['Date', date_str],
        ['Status', 'Completed ✓'],
        ['Total Rows', str(session.total_rows)],
    ]

    info_table = Table(info_data, colWidths=[5*cm, 12*cm])
    info_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), LIGHT_BLUE),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (1, 0), (1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 0), (-1, -1), 11),
        ('TEXTCOLOR', (0, 0), (0, -1), PRIMARY),
        ('TEXTCOLOR', (1, 0), (1, -1), colors.HexColor('#1E293B')),
        ('TOPPADDING', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
        ('LEFTPADDING', (0, 0), (-1, -1), 14),
        ('RIGHTPADDING', (0, 0), (-1, -1), 14),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('ROWBACKGROUNDS', (1, 0), (1, -1), [colors.white, LIGHT_GRAY]),
    ]))
    elements.append(info_table)

    return elements


def _build_executive_summary(session, rows, styles):
    elements = []

    heading = ParagraphStyle('H1', fontSize=18, textColor=PRIMARY,
                              fontName='Helvetica-Bold', spaceAfter=12)
    elements.append(Paragraph('Executive Summary', heading))
    elements.append(HRFlowable(width='100%', thickness=1, color=BORDER, spaceAfter=12))

    total = session.total_rows or 1
    matched = session.matched_count
    partial = session.partial_match_count
    mismatched = session.mismatched_count
    skipped = session.skipped_count

    match_rate = round((matched / total) * 100) if total else 0

    summary_data = [
        ['Status', 'Count', 'Percentage'],
        ['Matched', str(matched), f'{round((matched/total)*100)}%'],
        ['Partial Match', str(partial), f'{round((partial/total)*100)}%'],
        ['Mismatched', str(mismatched), f'{round((mismatched/total)*100)}%'],
        ['Skipped', str(skipped), f'{round((skipped/total)*100)}%'],
        ['Total', str(total), '100%'],
    ]

    status_colors_map = [SUCCESS, WARNING, DANGER, NEUTRAL, PRIMARY]

    summary_table = Table(summary_data, colWidths=[7*cm, 4*cm, 6*cm])
    style = TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), PRIMARY),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 11),
        ('TOPPADDING', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
        ('LEFTPADDING', (0, 0), (-1, -1), 14),
        ('RIGHTPADDING', (0, 0), (-1, -1), 14),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
        ('BACKGROUND', (0, -1), (-1, -1), LIGHT_BLUE),
    ])

    for i, color in enumerate(status_colors_map, 1):
        if i < len(summary_data):
            style.add('TEXTCOLOR', (0, i), (0, i), color)
            style.add('FONTNAME', (0, i), (0, i), 'Helvetica-Bold')

    summary_table.setStyle(style)
    elements.append(summary_table)
    elements.append(Spacer(1, 0.5*cm))

    rate_style = ParagraphStyle('Rate', fontSize=13, textColor=PRIMARY,
                                 fontName='Helvetica-Bold', alignment=TA_CENTER)
    elements.append(Paragraph(f'Overall Match Rate: {match_rate}%', rate_style))
    elements.append(Spacer(1, 0.5*cm))

    narrative_style = ParagraphStyle('Narrative', fontSize=10,
                                      textColor=colors.HexColor('#475569'),
                                      fontName='Helvetica', leading=16)
    narrative = (
        f"This report presents the results of AI-assisted evidence validation performed on "
        f"{session.original_filename}. A total of {total} rows were processed, of which "
        f"{matched} ({round((matched/total)*100)}%) were fully matched, "
        f"{partial} ({round((partial/total)*100)}%) were partially matched, "
        f"{mismatched} ({round((mismatched/total)*100)}%) were mismatched, "
        f"and {skipped} ({round((skipped/total)*100)}%) were skipped due to missing or inaccessible evidence links."
    )
    elements.append(Paragraph(narrative, narrative_style))

    return elements


def _build_detailed_findings(rows, styles):
    elements = []

    heading = ParagraphStyle('H1', fontSize=18, textColor=PRIMARY,
                              fontName='Helvetica-Bold', spaceAfter=12)
    elements.append(Paragraph('Detailed Findings', heading))
    elements.append(HRFlowable(width='100%', thickness=1, color=BORDER, spaceAfter=16))

    label_style = ParagraphStyle('Label', fontSize=9, textColor=PRIMARY,
                                  fontName='Helvetica-Bold', spaceAfter=3)
    body_style = ParagraphStyle('Body', fontSize=9, textColor=colors.HexColor('#1E293B'),
                                 fontName='Helvetica', leading=14, spaceAfter=6)
    url_style = ParagraphStyle('URL', fontSize=8, textColor=colors.HexColor('#1B4B8A'),
                                fontName='Helvetica', spaceAfter=6, wordWrap='CJK')

    for row in rows:
        status = row.validation_status or 'pending'
        status_color = STATUS_COLORS.get(status, NEUTRAL)
        status_label = STATUS_LABELS.get(status, status.upper())
        score = row.validation_score or 0
        score_pct = int(score * 100)

        header_data = [[
            Paragraph(
                f"Row {row.row_number} | Sr.No: {row.sr_no or 'N/A'} | Process: {row.process or 'N/A'}",
                ParagraphStyle('RowHeader', fontSize=10, textColor=colors.white,
                                fontName='Helvetica-Bold')
            ),
            Paragraph(
                f"● {status_label} | Score: {score_pct}/100",
                ParagraphStyle('StatusP', fontSize=10, textColor=colors.white,
                                fontName='Helvetica-Bold', alignment=TA_RIGHT)
            )
        ]]

        header_table = Table(header_data, colWidths=[10*cm, 7*cm])
        header_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), status_color),
            ('TOPPADDING', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ]))

        body_rows = []

        if row.suggestive_test_performed:
            body_rows.append([
                Paragraph('SUGGESTIVE TEST PERFORMED', label_style),
                Paragraph(row.suggestive_test_performed[:1000], body_style)
            ])

        evidence_link = row.edited_evidence_link or row.evidence_link or 'N/A'
        body_rows.append([
            Paragraph('EVIDENCE LINK', label_style),
            Paragraph(evidence_link[:200], url_style)
        ])

        if row.validation_reasoning:
            body_rows.append([
                Paragraph('AI REASONING', label_style),
                Paragraph(row.validation_reasoning[:2000], body_style)
            ])

        if row.key_findings:
            findings = row.key_findings if isinstance(row.key_findings, list) else []
            findings_text = '<br/>'.join([f'• {f}' for f in findings[:10]])
            if findings_text:
                body_rows.append([
                    Paragraph('KEY FINDINGS', label_style),
                    Paragraph(findings_text, body_style)
                ])

        if row.matched_elements:
            body_rows.append([
                Paragraph('MATCHED', label_style),
                Paragraph(row.matched_elements[:500], body_style)
            ])

        if row.missing_elements:
            body_rows.append([
                Paragraph('MISSING', label_style),
                Paragraph(row.missing_elements[:500], body_style)
            ])

        if body_rows:
            body_table = Table(body_rows, colWidths=[4*cm, 13*cm])
            body_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (0, -1), LIGHT_BLUE),
                ('FONTSIZE', (0, 0), (-1, -1), 9),
                ('TOPPADDING', (0, 0), (-1, -1), 8),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
                ('LEFTPADDING', (0, 0), (-1, -1), 10),
                ('RIGHTPADDING', (0, 0), (-1, -1), 10),
                ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('ROWBACKGROUNDS', (1, 0), (1, -1), [colors.white, LIGHT_GRAY]),
            ]))

        block = KeepTogether([
            header_table,
            body_table if body_rows else Spacer(1, 0.1*cm),
            Spacer(1, 0.5*cm),
        ])
        elements.append(block)

    return elements
