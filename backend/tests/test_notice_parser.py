import pytest
from app.services.exam_notice_parser import ExamNoticeParserService


def test_parse_notice_text_extraction():
    sample_pages = [
        (1, "TRIBUNAL DE JUSTIÇA DO ESTADO DE SÃO PAULO\nEDITAL Nº 01/2026 DE ABERTURA DE INSCRIÇÕES\nBanca examinadora: VUNESP"),
        (2, "Inscrições: 10/06/2026 a 12/07/2026\nData da prova: 15/09/2026"),
        (3, "Cargo: Escrevente Técnico Judiciário - Requisitos: Ensino Médio - Vencimentos: R$ 6.043,54 - 300 vagas"),
        (4, "CONTEÚDO PROGRAMÁTICO:\nLíngua Portuguesa\nDireito Constitucional\nDireito Administrativo"),
    ]

    parsed = ExamNoticeParserService.parse_notice_text(sample_pages)

    assert "TRIBUNAL DE JUSTIÇA" in parsed.organization
    assert parsed.year == 2026
    assert parsed.exam_board == "VUNESP"
    assert parsed.test_date == "15/09/2026"
    assert parsed.registration_start_date == "10/06/2026"
    assert len(parsed.positions) >= 1
    assert any("Escrevente" in p.title for p in parsed.positions)
    assert len(parsed.disciplines) >= 3


def test_compare_notice_versions_diff():
    original = {
        "notice_number": "Edital 01/2026",
        "test_date": "15/09/2026",
        "registration_end_date": "12/07/2026",
        "disciplines": [
            {"name": "Língua Portuguesa", "weight": 2.0},
            {"name": "Direito Constitucional", "weight": 2.0},
        ],
    }

    rectification = {
        "notice_number": "Retificação 01/2026",
        "test_date": "22/09/2026",
        "registration_end_date": "19/07/2026",
        "disciplines": [
            {"name": "Língua Portuguesa", "weight": 2.0},
            {"name": "Direito Constitucional", "weight": 2.0},
            {"name": "Direito Digital (LGPD)", "weight": 1.0},
        ],
    }

    diff = ExamNoticeParserService.compare_notice_versions(original, rectification)

    assert diff["has_changes"] is True
    assert diff["total_changes"] == 3  # data prova, inscricoes, disciplina nova
    fields_changed = [c["field"] for c in diff["changes"]]
    assert "Data da Prova" in fields_changed
    assert "Término das Inscrições" in fields_changed
    assert any("Direito Digital" in f for f in fields_changed)
