from app.core.config import settings
"""
Gerador nativo de Contrato Eletrônico em PDF (A4, texto selecionável, fonte >= 12pt — Art. 54 §3º CDC)
utilizando ReportLab (open-source, gratuito).
"""
import hashlib
import os
from typing import Any, Dict

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

NAVY = colors.HexColor("#142B45")
GOLD = colors.HexColor("#D6B46A")
FOREST = colors.HexColor("#174D3A")
CREAM = colors.HexColor("#FAF8F3")
BORDER = colors.HexColor("#D1D5DB")
CHARCOAL = colors.HexColor("#1F2937")
HIGHLIGHT_BG = colors.HexColor("#FFF8E7")

HIGHLIGHT_CLAUSE_KEYWORDS = (
    "CLÁUSULA 13",
    "CLÁUSULA 14",
    "CLÁUSULA 15",
    "CLÁUSULA 20",
    "CLÁUSULA 22",
    "CLÁUSULA 23",
    "CLÁUSULA 24",
    "CLÁUSULA 26",
)


def _escape(text: str) -> str:
    return (
        (text or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def generate_contract_pdf(
    output_path: str,
    contract_number: str,
    contract_version: str,
    verification_code: str,
    content_sha256: str,
    rendered_text: str,
    summary_rows: list[tuple[str, str]],
    acceptance_info: Dict[str, Any],
) -> Dict[str, Any]:
    """Gera PDF A4 com fonte mínima 12pt, destaque em cláusulas restritivas e rodapé paginado."""
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=22 * mm,
        bottomMargin=22 * mm,
        title=f"Contrato Eletrônico {settings.BRAND_NAME} — {contract_number}",
        author=f"{settings.BRAND_NAME} — {settings.BRAND_LEGAL_NAME}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "OlivioTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=14,
        leading=18,
        textColor=colors.white,
        alignment=TA_LEFT,
    )
    subtitle_style = ParagraphStyle(
        "OlivioSub",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=13,
        textColor=GOLD,
    )
    # Fonte mínima 12pt exigida pelo Art. 54 §3º do CDC para contratos de adesão
    body_style = ParagraphStyle(
        "OlivioBody12",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=12,
        leading=16.5,
        textColor=CHARCOAL,
        alignment=TA_JUSTIFY,
        spaceAfter=6,
    )
    clause_heading_style = ParagraphStyle(
        "OlivioClauseHeading",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12.5,
        leading=16,
        textColor=NAVY,
        spaceBefore=10,
        spaceAfter=4,
    )
    highlight_body_style = ParagraphStyle(
        "OlivioHighlight12",
        parent=body_style,
        fontName="Helvetica-Bold",
        textColor=NAVY,
    )
    table_label_style = ParagraphStyle(
        "OlivioTblLabel",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=NAVY,
    )
    table_val_style = ParagraphStyle(
        "OlivioTblVal",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=11,
        leading=14,
        textColor=CHARCOAL,
    )

    story = []

    # Cabeçalho institucional
    header_table = Table(
        [
            [
                Paragraph(f"{_escape(settings.BRAND_NAME.upper())} — CONTRATO ELETRÔNICO DE PRESTAÇÃO DE SERVIÇOS", title_style),
            ],
            [
                Paragraph(
                    f"Contrato nº {_escape(contract_number)}  •  Modelo v{_escape(contract_version)}  •  {_escape(settings.FRONTEND_BASE_URL.rstrip('/'))}",
                    subtitle_style,
                ),
            ],
        ],
        colWidths=[174 * mm],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (0, 0), 10),
                ("BOTTOMPADDING", (0, 1), (0, 1), 10),
                ("LINEBELOW", (0, 1), (-1, 1), 2.5, GOLD),
            ]
        )
    )
    story.append(header_table)
    story.append(Spacer(1, 8 * mm))

    # Quadro Resumo Comercial
    story.append(Paragraph("QUADRO RESUMO DA CONTRATAÇÃO", clause_heading_style))
    tbl_data = [
        [Paragraph(_escape(k), table_label_style), Paragraph(_escape(v), table_val_style)]
        for k, v in summary_rows
    ]
    summary_table = Table(tbl_data, colWidths=[56 * mm, 118 * mm])
    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), CREAM),
                ("BACKGROUND", (1, 0), (1, -1), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(summary_table)
    story.append(Spacer(1, 6 * mm))

    # Cláusulas Contratuais (fonte >= 12pt com destaque em limitações de direitos)
    in_highlight_clause = False
    for raw_line in rendered_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        upper = line.upper()
        if upper.startswith("CLÁUSULA "):
            in_highlight_clause = any(upper.startswith(k) for k in HIGHLIGHT_CLAUSE_KEYWORDS)
            if in_highlight_clause:
                box = Table(
                    [[Paragraph(f"[DESTAQUE LEGAL] {_escape(line)}", highlight_body_style)]],
                    colWidths=[174 * mm],
                )
                box.setStyle(
                    TableStyle(
                        [
                            ("BACKGROUND", (0, 0), (-1, -1), HIGHLIGHT_BG),
                            ("LINEBEFORE", (0, 0), (0, -1), 3, GOLD),
                            ("LEFTPADDING", (0, 0), (-1, -1), 8),
                            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                            ("TOPPADDING", (0, 0), (-1, -1), 5),
                            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                        ]
                    )
                )
                story.append(Spacer(1, 3 * mm))
                story.append(box)
                story.append(Spacer(1, 2 * mm))
            else:
                story.append(Paragraph(_escape(line), clause_heading_style))
        else:
            style = highlight_body_style if in_highlight_clause else body_style
            story.append(Paragraph(_escape(line), style))

    # Bloco de Evidências do Aceite Eletrônico e Integridade
    story.append(Spacer(1, 6 * mm))
    story.append(Paragraph("REGISTRO DE ACEITE ELETRÔNICO E INTEGRIDADE DOCUMENTAL", clause_heading_style))
    ev_rows = [
        ("Número do Contrato", contract_number),
        ("Data/Hora do Aceite (UTC)", str(acceptance_info.get("accepted_at") or "—")),
        ("Método de Formalização", "Aceite eletrônico expresso em área autenticada (MP nº 2.200-2/2001)"),
        ("Código de Verificação", f"{verification_code} (consulta em {settings.FRONTEND_BASE_URL.rstrip('/')}/verificar-contrato)"),
        ("Hash SHA-256 (Integridade)", content_sha256),
        ("Observação Legal", "O hash SHA-256 assegura a integridade do texto contratual formalizado e não constitui assinatura digital certificada ICP-Brasil."),
    ]
    ev_table = Table(
        [[Paragraph(_escape(k), table_label_style), Paragraph(_escape(v), table_val_style)] for k, v in ev_rows],
        colWidths=[56 * mm, 118 * mm],
    )
    ev_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), CREAM),
                ("GRID", (0, 0), (-1, -1), 0.5, GOLD),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(ev_table)

    def _draw_footer(canvas, doc_obj):
        canvas.saveState()
        canvas.setStrokeColor(GOLD)
        canvas.setLineWidth(0.7)
        canvas.line(18 * mm, 16 * mm, 192 * mm, 16 * mm)
        canvas.setFont("Helvetica", 8.5)
        canvas.setFillColor(NAVY)
        canvas.drawString(
            18 * mm,
            11.5 * mm,
            f"{settings.BRAND_NAME} • CNPJ {settings.BRAND_CNPJ} • Contrato {contract_number} • SHA-256: {content_sha256[:16]}...",
        )
        canvas.drawRightString(192 * mm, 11.5 * mm, f"Página {canvas.getPageNumber()}")
        canvas.restoreState()

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)

    with open(output_path, "rb") as f:
        raw = f.read()
    return {
        "file_path": output_path,
        "filename": os.path.basename(output_path),
        "file_sha256": hashlib.sha256(raw).hexdigest(),
        "size_bytes": len(raw),
    }
