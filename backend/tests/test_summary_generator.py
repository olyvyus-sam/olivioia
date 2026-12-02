import pytest
from app.models.summary import SummaryTypeEnum
from app.services.pdf_export import PDFExportService
from app.services.summary_generator import SummaryGeneratorService


def test_summary_prompt_instructions():
    for stype in SummaryTypeEnum:
        prompt = SummaryGeneratorService.get_summary_prompt_instructions(stype, "Ato Administrativo")
        assert len(prompt) > 20
        assert "Ato Administrativo" in prompt
        if stype == SummaryTypeEnum.QUADRO_COMPARATIVO:
            assert "TABELA MARKDOWN" in prompt
        if stype == SummaryTypeEnum.REVISAO_ULTIMA_HORA:
            assert "Mnemônicos" in prompt or "Prazos" in prompt


def test_pdf_export_service_html_generation():
    html_output = PDFExportService.markdown_to_printable_html(
        title="Resumo: Direito Constitucional",
        content_markdown="# Título\n\n| Item | Valor |\n|---|---|\n| A | B |",
        summary_type="quadro_comparativo",
    )
    assert "<!DOCTYPE html>" in html_output
    assert "@media print" in html_output
    assert "Resumo: Direito Constitucional" in html_output
    assert "quadro comparativo" in html_output
