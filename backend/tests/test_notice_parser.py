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


# --- RIP-002: composite position evidence matching (generic, no board-specific rules) ---

import pytest as _pytest


@pytest.mark.parametrize(
    ("title", "specialty", "excerpt", "page_text"),
    [
        (
            "Auditor Federal de Controle Externo — Controle Externo — Auditoria de Tecnologia da Informação",
            "Controle Externo — Auditoria de Tecnologia da Informação",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO – ÁREA DE CONTROLE EXTERNO /\n"
            "ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO\n"
            "(Retificado por meio do Edital nº 2 – TCU/AUFC)",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO – ÁREA DE CONTROLE EXTERNO /\n"
            "ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO\n"
            "(Retificado por meio do Edital nº 2 – TCU/AUFC)",
        ),
        (
            "Auditor Federal de Controle Externo — Área de Controle Externo — Orientação: Auditoria de Tecnologia da Informação",
            "Controle Externo — Auditoria de Tecnologia da Informação",
            "numeração 1\n2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO - AREA DE CONTROLE EXTERNO\n"
            "ORIENTACAO: AUDITORIA DE TECNOLOGIA DA INFORMACAO",
            "numeração 1\n2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO - AREA DE CONTROLE EXTERNO\n"
            "ORIENTACAO: AUDITORIA DE TECNOLOGIA DA INFORMACAO",
        ),
        (
            "Analista Judiciário — Subárea: Controle Externo — Ênfase: Auditoria",
            "Controle Externo — Auditoria",
            "Cargo: Analista Judiciário\nÁrea de Controle Externo\nÊnfase em Auditoria",
            "Cargo: Analista Judiciário\nÁrea de Controle Externo\nÊnfase em Auditoria",
        ),
        (
            "Escrevente Técnico Judiciário",
            "",
            "Cargo: Escrevente Técnico Judiciário - Requisitos: Ensino Médio",
            "Cargo: Escrevente Técnico Judiciário - Requisitos: Ensino Médio",
        ),
        (
            "Técnico — Ênfase: Enfermagem — Formação: Técnico em Enfermagem",
            "Enfermagem — Técnico em Enfermagem",
            "Cargo: Técnico\nÊnfase em Enfermagem\nHabilitação: Técnico em Enfermagem",
            "Cargo: Técnico\nÊnfase em Enfermagem\nHabilitação: Técnico em Enfermagem",
        ),
        (
            "Auditor",
            "Controle Externo",
            "| Auditor | Controle Externo | Superior |",
            "| Auditor | Controle Externo | Superior |",
        ),
        (
            "Professor — Língua Portuguesa",
            "Língua Portuguesa",
            "Cargo: Professor de Língua Portuguesa",
            "Cargo: Professor de Língua Portuguesa",
        ),
    ],
)
def test_position_evidence_accepts_composite_components_with_typographic_variants(
    title, specialty, excerpt, page_text,
):
    assert ExamNoticeParserService.position_evidence_matches(title, specialty, excerpt, page_text) is True


@pytest.mark.parametrize(
    ("title", "specialty", "excerpt", "page_text"),
    [
        # Same cargo, different area.
        (
            "Auditor Federal de Controle Externo — Controle Interno — Auditoria de Tecnologia da Informação",
            "Controle Interno — Auditoria de Tecnologia da Informação",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO – ÁREA DE CONTROLE EXTERNO /\n"
            "ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO – ÁREA DE CONTROLE EXTERNO /\n"
            "ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO",
        ),
        # Same cargo and area, different orientation.
        (
            "Auditor Federal de Controle Externo — Controle Externo — Auditoria de Sistemas",
            "Controle Externo — Auditoria de Sistemas",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO – ÁREA DE CONTROLE EXTERNO /\n"
            "ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO – ÁREA DE CONTROLE EXTERNO /\n"
            "ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO",
        ),
        # Neighboring cargo with similar words (trailing continuation).
        (
            "Auditor",
            "",
            "2 DO CARGO DE AUDITOR FISCAL DE CONTROLE EXTERNO",
            "2 DO CARGO DE AUDITOR FISCAL DE CONTROLE EXTERNO",
        ),
        # Prefix is not a full identity.
        (
            "Auditor Federal",
            "",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO",
        ),
        # Components dispersed across different cargo units.
        (
            "Auditor Federal — Controle Externo — Auditoria de Tecnologia da Informação",
            "Controle Externo — Auditoria de Tecnologia da Informação",
            "2 DO CARGO DE AUDITOR FEDERAL – ÁREA DE CONTROLE EXTERNO\n"
            "3 DO CARGO DE ANALISTA – ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO",
            "2 DO CARGO DE AUDITOR FEDERAL – ÁREA DE CONTROLE EXTERNO\n"
            "3 DO CARGO DE ANALISTA – ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO",
        ),
        # Missing required component.
        (
            "Auditor Federal — Controle Externo — Auditoria de Tecnologia da Informação",
            "Controle Externo — Auditoria de Tecnologia da Informação",
            "2 DO CARGO DE AUDITOR FEDERAL – ÁREA DE CONTROLE EXTERNO",
            "2 DO CARGO DE AUDITOR FEDERAL – ÁREA DE CONTROLE EXTERNO",
        ),
        # Ambiguous: the complete identity appears twice in the same excerpt.
        (
            "Analista — Controle Externo — Auditoria",
            "Controle Externo — Auditoria",
            "Cargo: Analista — Área de Controle Externo — Orientação: Auditoria\n"
            "Cargo: Analista — Área de Controle Externo — Orientação: Auditoria",
            "Cargo: Analista — Área de Controle Externo — Orientação: Auditoria\n"
            "Cargo: Analista — Área de Controle Externo — Orientação: Auditoria",
        ),
        # Claimed component belongs to a different page/document window.
        (
            "Auditor Federal de Controle Externo — Controle Externo — Auditoria de Tecnologia da Informação",
            "Controle Externo — Auditoria de Tecnologia da Informação",
            "2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO – ÁREA DE CONTROLE EXTERNO /\n"
            "ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO",
            "Página sem o trecho do cargo.",
        ),
        # Near-match is not accepted as exact semantic identity.
        (
            "Auditoria de Tecnologia da Informação",
            "",
            "Auditoria de Tecnologias da Informação",
            "Auditoria de Tecnologias da Informação",
        ),
    ],
)
def test_position_evidence_rejects_partial_neighboring_dispersed_or_ambiguous_matches(
    title, specialty, excerpt, page_text,
):
    assert ExamNoticeParserService.position_evidence_matches(title, specialty, excerpt, page_text) is False
