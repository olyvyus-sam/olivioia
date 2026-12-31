"""
MOY Intelligence Engine — Núcleo Centralizado e Agnóstico a Concurso (Etapas 02, 04, 06, 07).

Responsabilidades:
- Importação 100% idempotente do concurso de referência UFRN 151/2026-PROGESP (44 págs., 15 seções)
- Bootstrap agnóstico para qualquer novo concurso/cargo/banca sem contaminação da UFRN
- Consulta unificada para Central de Estudos, Raio-X da Banca, Banco de Questões, Simulados,
  Tutor Virtual, Trilhas, Plano de Estudos (4 ciclos / 120m / 24h-72h-7d), Caderno de Erros,
  Biblioteca Inteligente, Prova Didática e Painel de Desempenho
- Geração fundamentada de novos simulados com orquestração multi-IA + validação adversarial obrigatória
- Detecção explícita de lacunas documentais no Tutor Virtual (nunca fabricar conteúdo ausente)
"""

from __future__ import annotations

import hashlib
import json
import re
import time
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Sequence
from uuid import UUID

import uuid as _uuid
from sqlalchemy import and_, delete, func, select, text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.services import content_access as access
from app.models.adaptive import StudyPlan, StudyPlanItem
from app.models.catalog import UserExam
from app.models.document import Document, DocumentStatusEnum
from app.models.exam import (
    Discipline,
    Exam,
    ExamBoard,
    ExamNotice,
    ExamPosition,
    PositionDiscipline,
    Topic,
)
from app.models.intelligence_engine import (
    AdversarialValidationLog,
    BibliographySource,
    ContestIntelligenceProfile,
    DidacticRehearsal,
    DidacticTheme,
    DocumentaryGap,
    ErrorNotebookEntry,
    HistoricalQuestionAnalysis,
    StudyPriorityItem,
    TranspositionMatrixEntry,
    TrapMapEntry,
)
from app.models.question import (
    Question,
    QuestionAttempt,
    QuestionTypeEnum,
    SimulatedExam,
    SimulatedExamAttempt,
)
from app.services.adversarial_validator import (
    classify_student_answer,
    sanitize_untrusted_document_text,
    validate_question_adversarially,
)
from app.services.ai_orchestrator import generate_with_fallback, get_ai_ecosystem_matrix
from app.services.ufrn_151_2026_dataset import (
    UFRN_AXES,
    UFRN_BIBLIOGRAPHY,
    UFRN_DIDACTIC_THEMES,
    UFRN_DOCUMENTARY_GAPS,
    UFRN_PRIORITIES,
    UFRN_PROFILE_METADATA,
    UFRN_TRANSPOSITION,
    UFRN_TRAPS,
    load_ufrn_canonical_json,
)

UFRN_EXAM_TITLE = "UFRN — Professor Substituto — Ciências Sociais (Edital 151/2026-PROGESP)"
UFRN_BOARD_NAME = "UFRN — Comissão DCS/CCHLA"
UFRN_SIMULATED_TITLE = "Simulado Preditivo Inédito — UFRN 151/2026 (30 Questões)"

# Padrões que disparam comunicação obrigatória de lacuna documental no Tutor Virtual
GAP_DETECTION_PATTERNS = [
    ("GAP_PAUGAM_CAPS_4_20", r"paugam.*cap[ií]tulo\s*(4|5|6|7|8|9|1\d|20|quatro|cinco|seis|sete|oito|nove|dez)"),
    ("GAP_PAUGAM_CAPS_4_20", r"cap[ií]tulos?\s*(4\s*[-aà]\s*20|4\s*a\s*10|11\s*a\s*17|18\s*a\s*20)"),
    ("GAP_PAUGAM_CAPS_4_20", r"paugam.*(amostragem|question[aá]rio|entrevista|observa[cç][aã]o|arquivos|redes|longitudinal|restitui[cç][aã]o|estat[ií]stic)"),
    ("GAP_DURKHEIM_EDIPRO_2018", r"(edipro|pagin[aá][cç][aã]o.*durkheim|p[aá]gina.*educa[cç][aã]o\s+moral.*2018)"),
    ("GAP_SELL_EDICAO_2018", r"sell.*(edi[cç][aã]o\s+2018|p[aá]gina.*2018)"),
    ("GAP_CADERNO_076_2023", r"(076/2023|caderno\s+076|prova\s+076)"),
]



async def _ensure_verified_edital_document(
    db: AsyncSession,
    *,
    exam_id: UUID,
    notice_id: UUID,
    filename: str,
    file_path: str,
    sha256: str,
) -> Document:
    doc = (
        await db.execute(
            select(Document).where(
                Document.exam_id == exam_id,
                Document.official_notice_id == notice_id,
                Document.user_id.is_(None), Document.official_verification_status == "verified",
            ).limit(1)
        )
    ).scalar_one_or_none()
    if doc:
        return doc
    doc = Document(
        user_id=None,
        exam_id=exam_id,
        official_notice_id=notice_id,
        title=filename,
        original_filename=filename,
        storage_path=file_path,
        file_type="application/pdf",
        file_size_bytes=192535,
        status=DocumentStatusEnum.COMPLETED,
        total_pages=44,
        sha256_hash=sha256,
        official_verification_status=(
            __import__("app.services.document_provenance", fromlist=["build_document_provenance"])
            .build_document_provenance(
                declared_origin="official_portal",
                sha256_hash=sha256,
                official_source_url="https://sigrh.ufrn.br/publico/concursos/354/vaga/4843?previousLink=em-andamento",
                extraction_status="completed",
                structural_validation_status="valid",
                syllabus_validation_status="validated",
                human_review_status="approved",
                institutional_fetch_verified=False,
            )["7_official_verification_status"]
        ),
        official_verification_method="reviewed_source",
        official_source_url="https://sigrh.ufrn.br/publico/concursos/354/vaga/4843?previousLink=em-andamento",
        official_verified_at=datetime.now(timezone.utc),
        metadata_payload={
            "is_shared_catalog": True,
            "doc_category": "EDITAL_PRINCIPAL",
            "source_authority": "material_autoral_secundario_verificado",
            "provenance": __import__("app.services.document_provenance", fromlist=["build_document_provenance"]).build_document_provenance(
                declared_origin="official_portal",
                sha256_hash=sha256,
                official_source_url="https://sigrh.ufrn.br/publico/concursos/354/vaga/4843?previousLink=em-andamento",
                extraction_status="completed",
                structural_validation_status="valid",
                syllabus_validation_status="validated",
                human_review_status="approved",
                institutional_fetch_verified=False,
            ),
        },
    )
    db.add(doc)
    await db.flush()
    return doc


async def _ensure_ssot_snapshot(
    db: AsyncSession,
    *,
    exam_id: UUID,
    notice_id: Optional[UUID],
    position_id: Optional[UUID],
    validated_disciplines: List[Dict[str, Any]],
    rules: Dict[str, Any],
) -> UUID:
    cols_res = await db.execute(
        sa_text("SELECT column_name FROM information_schema.columns WHERE table_name = :t"),
        {"t": "exam_ssot_snapshots"},
    )
    cols = {r[0] for r in cols_res.fetchall()}
    has_quarantine = "is_quarantined" in cols

    where_q = "AND is_quarantined = FALSE" if has_quarantine else ""
    existing = (
        await db.execute(
            sa_text(f"SELECT id FROM exam_ssot_snapshots WHERE exam_id = :exam_id AND position_id IS NOT DISTINCT FROM :position AND notice_id IS NOT DISTINCT FROM :notice {where_q} ORDER BY ssot_version DESC LIMIT 1"),
            {"exam_id": str(exam_id), "position": position_id, "notice": notice_id},
        )
    ).scalar_one_or_none()
    if existing:
        return existing if isinstance(existing, UUID) else UUID(str(existing))

    snap_id = _uuid.uuid4()
    facts = {"validated_disciplines": validated_disciplines}
    fingerprint = hashlib.sha256(
        json.dumps({"exam_id": str(exam_id), "validated_disciplines": validated_disciplines}, sort_keys=True).encode("utf-8")
    ).hexdigest()

    extra_cols = ""
    extra_vals = ""
    params = {
        "id": str(snap_id),
        "exam_id": str(exam_id),
        "position_id": str(position_id) if position_id else None,
        "notice_id": str(notice_id) if notice_id else None,
        "state": "VALIDATED",
        "readiness": json.dumps({"status": "READY", "source": "moy_intelligence_engine"}),
        "facts": json.dumps(facts),
        "rules": json.dumps(rules or {}),
        "report": json.dumps({"validated": True}),
    }
    if has_quarantine:
        extra_cols += ", architecture_version, is_quarantined, content_fingerprint"
        extra_vals += ", 2, FALSE, :fp"
        params["fp"] = fingerprint

    await db.execute(
        sa_text(f"""
            INSERT INTO exam_ssot_snapshots (
                id, exam_id, position_id, notice_id, document_version, ssot_version,
                state, has_validated_positions, has_validated_syllabus, has_validated_exam_rules,
                has_validated_test_date, is_non_objective_selection, evidence_coverage_score,
                readiness_matrix_json, official_facts_json, exam_rules_json, validation_report_json
                {extra_cols}
            ) VALUES (
                :id, :exam_id, :position_id, :notice_id, 1, 1,
                :state, TRUE, TRUE, TRUE,
                TRUE, FALSE, 1.0,
                CAST(:readiness AS jsonb), CAST(:facts AS jsonb), CAST(:rules AS jsonb), CAST(:report AS jsonb)
                {extra_vals}
            )
        """),
        params,
    )
    await db.flush()
    return snap_id


async def import_ufrn_151_2026(
    db: AsyncSession,
    *,
    user_id: Optional[UUID] = None,
    create_user_simulation: bool = True,
) -> Dict[str, Any]:
    """
    Importação 100% idempotente do concurso UFRN Edital 151/2026-PROGESP.
    Executar múltiplas vezes NÃO duplica nenhum registro (reconcilia via chaves naturais).
    Todas as 30 questões inéditas passam pela validação adversarial antes de serem persistidas.
    """
    canonical = load_ufrn_canonical_json()
    questions_30 = canonical["questions_30"]
    historical_32 = canonical["historical_32"]

    # 1. ExamBoard (idempotente)
    board = (
        await db.execute(select(ExamBoard).where(ExamBoard.name == UFRN_BOARD_NAME))
    ).scalar_one_or_none()
    if not board:
        board = ExamBoard(
            name=UFRN_BOARD_NAME,
            description="Comissão Examinadora do Departamento de Ciências Sociais (DCS/CCHLA — UFRN).",
            historical_tendencies={
                "primary_paper": "DCS 027/2023 (12 aplicadas, 10 válidas, 2 anuladas; 10x 4/16 + 2x 3/8)",
                "complementary_paper": "FACISA 020/2019 (20 aplicadas, 19 válidas, 1 anulada; 4 alternativas)",
                "warning": "Amostras não agregadas como banca única; frequências históricas não são probabilidades.",
            },
        )
        db.add(board)
        await db.flush()

    # 2. Exam (idempotente)
    exam = (
        await db.execute(select(Exam).where(Exam.title == UFRN_EXAM_TITLE))
    ).scalar_one_or_none()
    if not exam:
        exam = Exam(
            title=UFRN_EXAM_TITLE,
            organization="Universidade Federal do Rio Grande do Norte (UFRN)",
            year=2026,
            state="RN",
            is_active=True,
            board_id=board.id,
        )
        db.add(exam)
        await db.flush()

    # 3. ExamNotice (idempotente)
    notice = (
        await db.execute(
            select(ExamNotice).where(
                ExamNotice.exam_id == exam.id,
                ExamNotice.notice_number == "151/2026-PROGESP",
            )
        )
    ).scalar_one_or_none()
    if not notice:
        notice = ExamNotice(
            exam_id=exam.id,
            notice_number="151/2026-PROGESP",
            version_sequence=1,
            is_rectification=False,
            publication_date=date(2026, 12, 4),
            test_date=date(2027, 1, 25),
            original_file_path="backend/fixtures/ufrn_151_2026/Operacao_Hack_de_Banca_UFRN_151_2026.pdf",
            parsed_metadata=UFRN_PROFILE_METADATA["evaluation_rules"],
        )
        db.add(notice)
        await db.flush()

    # 4. ExamPosition (idempotente)
    position = (
        await db.execute(
            select(ExamPosition).where(
                ExamPosition.notice_id == notice.id,
                ExamPosition.title == "Professor Substituto — Ciências Sociais",
            )
        )
    ).scalar_one_or_none()
    if not position:
        position = ExamPosition(
            notice_id=notice.id,
            title="Professor Substituto — Ciências Sociais",
            position_code="DCS-151-2026",
            area="Ciências Sociais",
            specialty="Sociologia / Teoria Social / Metodologia",
            locality="Natal/RN (CCHLA — DCS)",
            validation_status="VALIDATED",
            education_level="Mestrado ou Doutorado em Ciências Sociais, Sociologia ou Ciência Política",
            requirements="Mestrado ou Doutorado em Ciências Sociais, Sociologia ou Ciência Política (20h semanais)",
            salary_raw="Conforme tabela Magistério Superior 20h (Edital 151/2026-PROGESP)",
            vacancies_direct=1,
            vacancies_cr=False,
            test_stages=UFRN_PROFILE_METADATA["evaluation_rules"],
            discursive_test_rules=None,  # Edital NÃO exige prova discursiva
        )
        db.add(position)
        await db.flush()

    verified_doc = await _ensure_verified_edital_document(
        db,
        exam_id=exam.id,
        notice_id=notice.id,
        filename="Operacao_Hack_de_Banca_UFRN_151_2026.pdf",
        file_path="backend/fixtures/ufrn_151_2026/Operacao_Hack_de_Banca_UFRN_151_2026.pdf",
        sha256=UFRN_PROFILE_METADATA["source_document_sha256"],
    )

    # 5. 6 Disciplines (E1..E6) + Topics + PositionDiscipline (idempotente)
    disciplines_by_code: Dict[str, Discipline] = {}
    topics_by_axis: Dict[str, List[Topic]] = {}
    for idx, axis in enumerate(UFRN_AXES, start=1):
        disc_name = f"{axis['code']} — {axis['name']}"
        disc = (
            await db.execute(
                select(Discipline).where(
                    Discipline.notice_id == notice.id,
                    Discipline.name == disc_name,
                )
            )
        ).scalar_one_or_none()
        if not disc:
            disc = Discipline(
                notice_id=notice.id,
                name=disc_name,
                weight=1.0,
                order_index=idx,
                validation_status="VALIDATED",
                evidence_page=17,
                evidence_excerpt=f"Eixo oficial {axis['code']}: {axis['name']}",
            )
            db.add(disc)
            await db.flush()
        disciplines_by_code[axis["code"]] = disc

        # PositionDiscipline link
        pos_link = (
            await db.execute(
                select(PositionDiscipline).where(
                    PositionDiscipline.position_id == position.id,
                    PositionDiscipline.discipline_id == disc.id,
                )
            )
        ).scalar_one_or_none()
        if not pos_link:
            db.add(
                PositionDiscipline(
                    exam_id=exam.id,
                    notice_id=notice.id,
                    position_id=position.id,
                    discipline_id=disc.id,
                    scope_type="SPECIFIC",
                    question_count_override=axis["target_questions"],
                    validation_status="VALIDATED",
                )
            )

        axis_topics: List[Topic] = []
        for t_idx, t_title in enumerate(axis["topics"], start=1):
            topic = (
                await db.execute(
                    select(Topic).where(
                        Topic.discipline_id == disc.id,
                        Topic.title == t_title,
                    )
                )
            ).scalar_one_or_none()
            if not topic:
                topic = Topic(
                    discipline_id=disc.id,
                    title=t_title,
                    order_index=t_idx,
                    validation_status="VALIDATED",
                    evidence_document_id=verified_doc.id,
                    evidence_page=17,
                    evidence_excerpt=f"Eixo {axis['code']} ({axis['name']}): {t_title}",
                    scope_position_id=position.id,
                )
                db.add(topic)
                await db.flush()
            axis_topics.append(topic)
        topics_by_axis[axis["code"]] = axis_topics

    # 6. ContestIntelligenceProfile (upsert idempotente)
    profile = (
        await db.execute(
            select(ContestIntelligenceProfile).where(
                ContestIntelligenceProfile.exam_id == exam.id,
                ContestIntelligenceProfile.protocol_version == "1.0",
            )
        )
    ).scalar_one_or_none()
    if not profile:
        profile = ContestIntelligenceProfile(
            exam_id=exam.id,
            position_id=position.id,
            protocol_version="1.0",
            status="aprovado",
            is_synthetic_fixture=False,
            **UFRN_PROFILE_METADATA,
        )
        db.add(profile)
        await db.flush()
    else:
        for k, v in UFRN_PROFILE_METADATA.items():
            setattr(profile, k, v)
        profile.position_id = position.id
        await db.flush()

    # 7. 32 HistoricalQuestionAnalysis (idempotente por profile_id + paper_code + question_number)
    hist_inserted = 0
    for item in historical_32:
        existing_h = (
            await db.execute(
                select(HistoricalQuestionAnalysis).where(
                    HistoricalQuestionAnalysis.profile_id == profile.id,
                    HistoricalQuestionAnalysis.paper_code == item["paper_code"],
                    HistoricalQuestionAnalysis.question_number == item["question_number"],
                )
            )
        ).scalar_one_or_none()
        if not existing_h:
            db.add(
                HistoricalQuestionAnalysis(
                    profile_id=profile.id,
                    exam_id=exam.id,
                    **item,
                )
            )
            hist_inserted += 1

    # 8. 4 BibliographySource (idempotente por profile_id + source_code)
    bib_inserted = 0
    for b in UFRN_BIBLIOGRAPHY:
        existing_b = (
            await db.execute(
                select(BibliographySource).where(
                    BibliographySource.profile_id == profile.id,
                    BibliographySource.source_code == b["source_code"],
                )
            )
        ).scalar_one_or_none()
        if not existing_b:
            db.add(BibliographySource(profile_id=profile.id, exam_id=exam.id, **b))
            bib_inserted += 1

    # 9. 8 TranspositionMatrixEntry (idempotente)
    for order, pat, ev, axis_c, bib_f, hyp, trap in UFRN_TRANSPOSITION:
        existing_t = (
            await db.execute(
                select(TranspositionMatrixEntry).where(
                    TranspositionMatrixEntry.profile_id == profile.id,
                    TranspositionMatrixEntry.entry_order == order,
                )
            )
        ).scalar_one_or_none()
        if not existing_t:
            db.add(
                TranspositionMatrixEntry(
                    profile_id=profile.id,
                    entry_order=order,
                    historical_pattern=pat,
                    evidence_ref=ev,
                    target_axis_code=axis_c,
                    bibliography_foundation=bib_f,
                    training_hypothesis=hyp,
                    trap_description=trap,
                    confidence_level="moderada",
                    evidence_class="HIPOTESE",
                )
            )

    # 10. 19 TrapMapEntry (idempotente)
    for order, title, rule, axis_c, src_ref in UFRN_TRAPS:
        existing_tr = (
            await db.execute(
                select(TrapMapEntry).where(
                    TrapMapEntry.profile_id == profile.id,
                    TrapMapEntry.entry_order == order,
                )
            )
        ).scalar_one_or_none()
        if not existing_tr:
            db.add(
                TrapMapEntry(
                    profile_id=profile.id,
                    entry_order=order,
                    distinction_title=title,
                    correction_rule=rule,
                    axis_code=axis_c,
                    source_reference=src_ref,
                )
            )

    # 11. 8 StudyPriorityItem (idempotente)
    for order, lvl, contents, just, axes_list, sug_q in UFRN_PRIORITIES:
        existing_p = (
            await db.execute(
                select(StudyPriorityItem).where(
                    StudyPriorityItem.profile_id == profile.id,
                    StudyPriorityItem.entry_order == order,
                )
            )
        ).scalar_one_or_none()
        if not existing_p:
            db.add(
                StudyPriorityItem(
                    profile_id=profile.id,
                    entry_order=order,
                    priority_level=lvl,
                    contents=contents,
                    justification=just,
                    axes=axes_list,
                    suggested_question_count=sug_q,
                )
            )

    # 12. 6 DidacticTheme (idempotente)
    for dt in UFRN_DIDACTIC_THEMES:
        existing_d = (
            await db.execute(
                select(DidacticTheme).where(
                    DidacticTheme.profile_id == profile.id,
                    DidacticTheme.theme_number == dt["theme_number"],
                )
            )
        ).scalar_one_or_none()
        if not existing_d:
            db.add(DidacticTheme(profile_id=profile.id, exam_id=exam.id, **dt))

    # 13. 5 DocumentaryGap (idempotente)
    for g in UFRN_DOCUMENTARY_GAPS:
        existing_g = (
            await db.execute(
                select(DocumentaryGap).where(
                    DocumentaryGap.profile_id == profile.id,
                    DocumentaryGap.gap_code == g["gap_code"],
                )
            )
        ).scalar_one_or_none()
        if not existing_g:
            db.add(DocumentaryGap(profile_id=profile.id, exam_id=exam.id, **g))

    validated_discs_payload = [
        {
            "id": str(disc.id),
            "name": disc.name,
            "topics": [
                {
                    "id": str(t.id),
                    "title": t.title,
                    "validation_status": "VALIDATED",
                    "evidence_document_id": str(verified_doc.id),
                    "evidence_page": t.evidence_page or 17,
                    "evidence_excerpt": t.evidence_excerpt or f"Tópico validado: {t.title}",
                }
                for t in topics_by_axis[code]
            ],
        }
        for code, disc in disciplines_by_code.items()
    ]
    ssot_snapshot_id = await _ensure_ssot_snapshot(
        db,
        exam_id=exam.id,
        notice_id=notice.id,
        position_id=position.id,
        validated_disciplines=validated_discs_payload,
        rules=UFRN_PROFILE_METADATA["evaluation_rules"],
    )

    # 14. 30 Original Questions (validadas adversarialmente + idempotentes via content_hash)
    allowed_axes = {a["code"] for a in UFRN_AXES}
    question_ids: List[str] = []
    q_inserted = 0
    q_validated = 0

    for q in questions_30:
        report = validate_question_adversarially(
            statement=q["statement"],
            options=q["options"],
            correct_option=q["correct_option"],
            justification=q["justification"],
            source_reference=q["source_reference"],
            assertions=q["assertions"],
            allowed_axes=allowed_axes,
            axis_code=q["axis_code"],
            blocked_scope_patterns=[r"paugam.*cap[ií]tulo\s*(4|5|6|7|8|9|1\d|20)"],
            require_exhaustive_combinatorial=True,
        )
        if report.verdict != "approved":
            raise ValueError(f"Questão UFRN Q{q['number']:02d} reprovada na validação adversarial: {report.errors}")
        q_validated += 1

        c_hash = report.checks_detail["content_hash"]
        disc = disciplines_by_code[q["axis_code"]]
        axis_topics = topics_by_axis[q["axis_code"]]
        topic = axis_topics[(q["number"] - 1) % len(axis_topics)] if axis_topics else None

        existing_q = (
            await db.execute(
                select(Question).where(
                    Question.exam_id == exam.id,
                    Question.content_hash == c_hash,
                    access.reusable_question(None),
                    Question.ssot_snapshot_id == ssot_snapshot_id,
                )
            )
        ).scalar_one_or_none()

        q_enum = (
            QuestionTypeEnum.MULTIPLA_ESCOLHA_16
            if len(q["options"]) == 16
            else QuestionTypeEnum.MULTIPLA_ESCOLHA_8
        )
        tax_meta = {
            "question_origin": "inedita_autoral",
            "is_official_exam_question": False,
            "axis_code": q["axis_code"],
            "axis_name": q["axis_name"],
            "topic_title": q["topic_title"],
            "estimated_difficulty": q["estimated_difficulty"],
            "assertions": q["assertions"],
            "vf_sequence": q["vf_sequence"],
            "correct_subset_label": q["correct_subset_label"],
            "transposition_note": q["transposition_note"],
            "distractor_note": q["distractor_note"],
            "combinatorial_option_count": len(q["options"]),
            "command": "Assinale a alternativa que contém todas e somente as assertivas corretas.",
        }

        if not existing_q:
            new_q = Question(
                exam_id=exam.id,
                discipline_id=disc.id,
                topic_id=topic.id if topic else None,
                board_id=board.id,
                question_type=q_enum,
                difficulty_level=4,
                statement=q["statement"],
                options_json=q["options"],
                correct_option=q["correct_option"],
                justification=q["justification"],
                distractor_explanations={"exaustivo": q["distractor_note"]},
                source_reference=q["source_reference"],
                cognitive_skill=f"Análise Combinatória — {q['topic_title']}"[:100],
                is_ai_generated=False,
                official_exam_name="Material Autoral Inédito — Operação UFRN 151/2026 (Não Oficial)",
                question_number_in_paper=q["number"],
                is_annulled=False,
                answer_changed=False,
                content_hash=c_hash,
                taxonomic_metadata=tax_meta,
                review_status="approved",
                ssot_snapshot_id=ssot_snapshot_id,
            )
            db.add(new_q)
            await db.flush()
            existing_q = new_q
            q_inserted += 1

            db.add(
                AdversarialValidationLog(
                    exam_id=exam.id,
                    question_id=new_q.id,
                    target_type="question",
                    target_ref=f"UFRN_151_2026_Q{q['number']:02d}",
                    generator_provider="canonical_pdf_import",
                    generator_model="Operacao_Hack_de_Banca_UFRN_151_2026.pdf",
                    reviewer_provider="deterministic_adversarial_validator",
                    reviewer_model="moy_adversarial_v1",
                    math_check_passed=report.math_check_passed,
                    conceptual_check_passed=report.conceptual_check_passed,
                    checks_detail=report.checks_detail,
                    verdict=report.verdict,
                    notes="Importação idempotente verificada (2^n subconjuntos únicos).",
                    latency_ms=1,
                )
            )
        else:
            existing_q.taxonomic_metadata = tax_meta
            existing_q.question_type = q_enum

        question_ids.append(str(existing_q.id))

    # 15. Vincular usuário (se informado) e disponibilizar o Simulado Original de 30 Questões + Plano 4 Ciclos
    sim_id: Optional[str] = None
    if user_id:
        user_exam = (
            await db.execute(
                select(UserExam).where(
                    UserExam.user_id == user_id,
                    UserExam.exam_id == exam.id,
                )
            )
        ).scalar_one_or_none()
        if not user_exam:
            db.add(
                UserExam(
                    user_id=user_id,
                    exam_id=exam.id,
                    position_id=position.id,
                    is_primary=True,
                )
            )
        if create_user_simulation:
            sim = (
                await db.execute(
                    select(SimulatedExam).where(
                        SimulatedExam.user_id == user_id,
                        SimulatedExam.exam_id == exam.id,
                        SimulatedExam.title == UFRN_SIMULATED_TITLE,
                    )
                )
            ).scalar_one_or_none()
            if not sim:
                sim = SimulatedExam(
                    user_id=user_id,
                    exam_id=exam.id,
                    title=UFRN_SIMULATED_TITLE,
                    total_questions=len(question_ids),
                    duration_minutes=240,
                    question_ids=question_ids,
                    question_format="combinatoria",
                    answers_draft={},
                    assertion_judgments_draft={},
                    status="not_started",
                    elapsed_seconds=0,
                    ssot_snapshot_id=ssot_snapshot_id,
                )
                db.add(sim)
                await db.flush()
            sim_id = str(sim.id)

    await db.commit()

    # Contagens reais pós-persistência
    total_hist = (
        await db.execute(
            select(func.count(HistoricalQuestionAnalysis.id)).where(
                HistoricalQuestionAnalysis.profile_id == profile.id
            )
        )
    ).scalar_one()
    total_q = (
        await db.execute(
            select(func.count(Question.id)).where(Question.exam_id == exam.id)
        )
    ).scalar_one()
    total_bib = (
        await db.execute(
            select(func.count(BibliographySource.id)).where(
                BibliographySource.profile_id == profile.id
            )
        )
    ).scalar_one()
    total_did = (
        await db.execute(
            select(func.count(DidacticTheme.id)).where(
                DidacticTheme.profile_id == profile.id
            )
        )
    ).scalar_one()
    total_gaps = (
        await db.execute(
            select(func.count(DocumentaryGap.id)).where(
                DocumentaryGap.profile_id == profile.id
            )
        )
    ).scalar_one()

    return {
        "status": "imported_idempotent",
        "exam_id": str(exam.id),
        "position_id": str(position.id),
        "profile_id": str(profile.id),
        "simulated_exam_id": sim_id,
        "counts": {
            "axes": len(disciplines_by_code),
            "questions_total": total_q,
            "questions_inserted_now": q_inserted,
            "questions_validated_adversarially": q_validated,
            "historical_analyses_total": total_hist,
            "historical_inserted_now": hist_inserted,
            "bibliography_sources_total": total_bib,
            "bibliography_inserted_now": bib_inserted,
            "didactic_themes_total": total_did,
            "documentary_gaps_total": total_gaps,
            "transposition_entries_total": len(UFRN_TRANSPOSITION),
            "trap_entries_total": len(UFRN_TRAPS),
            "study_priorities_total": len(UFRN_PRIORITIES),
        },
    }


async def bootstrap_generic_contest(
    db: AsyncSession,
    *,
    institution: str,
    edital_number: str,
    cargo: str,
    area: str,
    board_name: str,
    year: int,
    axes: Sequence[Dict[str, Any]],
    evaluation_rules: Optional[Dict[str, Any]] = None,
    requires_didactic_exam: bool = False,
    requires_discursive_exam: bool = False,
    is_synthetic_fixture: bool = False,
) -> Dict[str, Any]:
    """
    Etapa 06 — Generalização para QUALQUER concurso/cargo/banca/área.
    Isola completamente o novo concurso: NUNCA herda autores, formatos, prioridades ou
    regras específicas da UFRN.
    """
    clean_inst, _ = sanitize_untrusted_document_text(institution)
    clean_cargo, _ = sanitize_untrusted_document_text(cargo)
    clean_area, _ = sanitize_untrusted_document_text(area)

    board = (
        await db.execute(select(ExamBoard).where(ExamBoard.name == board_name))
    ).scalar_one_or_none()
    if not board:
        board = ExamBoard(
            name=board_name,
            description=f"Banca organizadora: {board_name}",
            historical_tendencies={},
        )
        db.add(board)
        await db.flush()

    title = f"{clean_inst} — {clean_cargo} (Edital {edital_number})"
    exam = (
        await db.execute(select(Exam).where(Exam.title == title))
    ).scalar_one_or_none()
    if not exam:
        exam = Exam(
            title=title,
            organization=clean_inst,
            year=year,
            is_active=True,
            board_id=board.id,
        )
        db.add(exam)
        await db.flush()

    notice = (
        await db.execute(
            select(ExamNotice).where(
                ExamNotice.exam_id == exam.id,
                ExamNotice.notice_number == edital_number,
            )
        )
    ).scalar_one_or_none()
    if not notice:
        notice = ExamNotice(
            exam_id=exam.id,
            notice_number=edital_number,
            version_sequence=1,
            is_rectification=False,
            original_file_path=f"generic/{edital_number}",
            parsed_metadata=evaluation_rules or {},
        )
        db.add(notice)
        await db.flush()

    position = (
        await db.execute(
            select(ExamPosition).where(
                ExamPosition.notice_id == notice.id,
                ExamPosition.title == clean_cargo,
            )
        )
    ).scalar_one_or_none()
    if not position:
        position = ExamPosition(
            notice_id=notice.id,
            title=clean_cargo,
            area=clean_area,
            validation_status="VALIDATED",
            test_stages=evaluation_rules or {},
        )
        db.add(position)
        await db.flush()

    created_axes = []
    for idx, ax in enumerate(axes, start=1):
        ax_name = f"{ax.get('code', f'E{idx}')} — {ax.get('name', f'Eixo {idx}')}"
        disc = (
            await db.execute(
                select(Discipline).where(
                    Discipline.notice_id == notice.id,
                    Discipline.name == ax_name,
                )
            )
        ).scalar_one_or_none()
        if not disc:
            disc = Discipline(
                notice_id=notice.id,
                name=ax_name,
                weight=float(ax.get("weight", 1.0)),
                order_index=idx,
                validation_status="VALIDATED",
            )
            db.add(disc)
            await db.flush()
        created_axes.append({"id": str(disc.id), "name": disc.name})

    profile = (
        await db.execute(
            select(ContestIntelligenceProfile).where(
                ContestIntelligenceProfile.exam_id == exam.id,
                ContestIntelligenceProfile.protocol_version == "1.0",
            )
        )
    ).scalar_one_or_none()
    if not profile:
        profile = ContestIntelligenceProfile(
            exam_id=exam.id,
            position_id=position.id,
            protocol_version="1.0",
            status="descoberto" if not is_synthetic_fixture else "fixture_sintetica",
            is_synthetic_fixture=is_synthetic_fixture,
            institution=clean_inst,
            edital_number=edital_number,
            cargo=clean_cargo,
            area=clean_area,
            requires_written_exam=True,
            requires_didactic_exam=requires_didactic_exam,
            requires_discursive_exam=requires_discursive_exam,
            evaluation_rules=evaluation_rules or {},
            executive_synthesis={
                "evidencia": "Edital cadastrado no protocolo permanente MOY; aguardando ingestão de provas históricas e bibliografia oficial deste concurso.",
                "inferencia": "Nenhuma inferência de banca disponível antes da auditoria documental.",
                "hipotese": "Sem hipóteses de cobrança até o carregamento de fontes verificáveis.",
            },
            corpus_inventory=[],
            historical_stats={"total_documental": {"aplicadas": 0, "validas": 0, "anuladas": 0}, "papers": []},
            dna_mechanisms=[],
            resolution_method=[],
            study_plan_template={"session_minutes_default": 120, "spaced_reviews_hours": [24, 72, 168], "cycles": []},
            official_links=[],
        )
        db.add(profile)
        await db.flush()

        # Registrar lacuna inicial honesta (sem fontes históricas ou bibliográficas ainda)
        db.add(
            DocumentaryGap(
                profile_id=profile.id,
                exam_id=exam.id,
                gap_code="GAP_INITIAL_SOURCES_PENDING",
                category="bibliografia",
                title="Provas anteriores e bibliografia ainda não ingeridas para este concurso",
                description="Este concurso foi inicializado de forma isolada. Nenhum autor, formato ou prioridade de outros concursos foi herdado.",
                affected_scope=[clean_area],
                recommended_action="Enviar o edital oficial, anexos, provas anteriores com gabaritos definitivos e referências bibliográficas deste concurso.",
            )
        )

    await db.commit()
    return {
        "exam_id": str(exam.id),
        "position_id": str(position.id),
        "profile_id": str(profile.id),
        "is_synthetic_fixture": is_synthetic_fixture,
        "axes": created_axes,
    }


def detect_documentary_gap_in_query(
    gaps: Sequence[DocumentaryGap],
    query: str,
) -> Optional[Dict[str, Any]]:
    """
    Detecta quando o estudante consulta o Tutor sobre conteúdo explicitamente fora
    da cobertura documental (ex.: Paugam caps. 4–20, paginação Edipro 2018, caderno 076/2023).
    """
    q_norm = (query or "").strip()
    if not q_norm:
        return None
    gaps_by_code = {g.gap_code: g for g in gaps if not g.is_resolved}

    for gap_code, pattern in GAP_DETECTION_PATTERNS:
        if gap_code in gaps_by_code and re.search(pattern, q_norm, re.IGNORECASE):
            g = gaps_by_code[gap_code]
            return {
                "gap_code": g.gap_code,
                "category": g.category,
                "title": g.title,
                "description": g.description,
                "recommended_action": g.recommended_action,
            }

    # Checagem genérica contra affected_scope das lacunas do concurso ativo
    q_low = q_norm.lower()
    for g in gaps:
        if g.is_resolved:
            continue
        for scope_term in (g.affected_scope or []):
            if len(str(scope_term)) >= 6 and str(scope_term).lower() in q_low:
                return {
                    "gap_code": g.gap_code,
                    "category": g.category,
                    "title": g.title,
                    "description": g.description,
                    "recommended_action": g.recommended_action,
                }
    return None


async def build_tutor_grounding_response(
    db: AsyncSession,
    *,
    exam_id: UUID,
    query: str,
    simulate_primary_failure: bool = False,
) -> Dict[str, Any]:
    """
    Tutor Virtual ancorado na base documental do concurso ativo (Etapa 7.5).
    - Se a pergunta recair sobre lacuna documental conhecida -> comunica a lacuna explicitamente
      e solicita material complementar, SEM inventar conteúdo.
    - Caso contrário -> injeta dossiê bibliográfico, ressalvas e mapa de armadilhas no prompt
      e aciona o AI Orchestrator com fallback controlado.
    """
    clean_query, inj = sanitize_untrusted_document_text(query)
    profile = (
        await db.execute(
            select(ContestIntelligenceProfile).where(ContestIntelligenceProfile.exam_id == exam_id)
        )
    ).scalar_one_or_none()
    if not profile:
        return {
            "grounded": False,
            "gap_detected": True,
            "gap": {
                "gap_code": "GAP_NO_CONTEST_PROFILE",
                "title": "Base documental estratégica ainda não carregada para este concurso",
                "description": "Não há dossiê bibliográfico aprovado associado ao concurso ativo.",
                "recommended_action": "Importe ou cadastre as fontes documentais deste concurso antes de solicitar explicações fundamentadas.",
            },
            "answer": (
                "Lacuna documental identificada: ainda não há base bibliográfica aprovada para este concurso. "
                "Por favor, envie o edital e as fontes bibliográficas correspondentes para que eu possa responder com sustentação verificável."
            ),
            "citations": [],
            "provider_telemetry": None,
        }

    gaps = (
        await db.execute(select(DocumentaryGap).where(DocumentaryGap.profile_id == profile.id))
    ).scalars().all()
    bibs = (
        await db.execute(select(BibliographySource).where(BibliographySource.profile_id == profile.id))
    ).scalars().all()
    traps = (
        await db.execute(select(TrapMapEntry).where(TrapMapEntry.profile_id == profile.id))
    ).scalars().all()

    matched_gap = detect_documentary_gap_in_query(gaps, clean_query)
    if matched_gap:
        return {
            "grounded": True,
            "gap_detected": True,
            "gap": matched_gap,
            "answer": (
                f"**Lacuna documental verificada ({matched_gap['gap_code']}):** {matched_gap['title']}.\n\n"
                f"{matched_gap['description']}\n\n"
                f"Por regra de integridade da MOY, não vou preencher este conteúdo com suposições ou memória sem sustentação documental. "
                f"**Ação recomendada:** {matched_gap['recommended_action']}"
            ),
            "citations": [f"Lacuna registrada: {matched_gap['gap_code']}"],
            "provider_telemetry": {"mode": "deterministic_gap_guard", "fallback_used": False},
        }

    if not bibs:
        return {
            "grounded": False,
            "gap_detected": True,
            "gap": {
                "gap_code": "GAP_NO_BIBLIOGRAPHY",
                "title": "Nenhuma referência bibliográfica consultada para este concurso",
                "description": "Este concurso ainda não possui obras verificadas na Biblioteca Inteligente.",
                "recommended_action": "Envie os textos ou capítulos oficiais do edital para habilitar respostas fundamentadas.",
            },
            "answer": (
                "Ainda não há referências bibliográficas verificadas cadastradas para este concurso. "
                "Envie o material complementar na Biblioteca Inteligente para respostas com citação real."
            ),
            "citations": [],
            "provider_telemetry": {"mode": "deterministic_gap_guard", "fallback_used": False},
        }

    bib_context = "\n".join(
        f"- {b.author} ({b.author_role}), '{b.title}' | Edição consultada: {b.consulted_edition} | "
        f"Capítulos cobertos: {', '.join(b.covered_chapters)} | "
        f"Capítulos AUSENTES/BLOQUEADOS: {', '.join(b.missing_chapters) or 'nenhum'} | "
        f"Ressalva: {b.edition_caveat} | Tese: {b.thesis}"
        for b in bibs
    )
    trap_context = "\n".join(
        f"- {t.distinction_title}: {t.correction_rule} ({t.source_reference})"
        for t in traps[:12]
    )

    system_prompt = (
        f"Você é o Tutor Virtual da MOY para o concurso {profile.institution} — {profile.edital_number} — {profile.cargo}.\n"
        "REGRAS INEGOCIÁVEIS:\n"
        "1. Responda APENAS com base nas referências consultadas abaixo. Nunca invente capítulos, páginas ou obras.\n"
        "2. Sempre cite o autor, a obra e o capítulo/lição efetivamente consultado e respeite as ressalvas de edição.\n"
        "3. Se a pergunta exigir conteúdo fora da cobertura documental, declare explicitamente a lacuna e peça o material complementar.\n"
        "4. Diferencie conceitos próximos e aponte armadilhas de prova pertinentes.\n\n"
        f"BIBLIOGRAFIA CONSULTADA:\n{bib_context}\n\n"
        f"MAPA DE ARMADILHAS:\n{trap_context}"
    )

    ai_res = await generate_with_fallback(
        prompt=clean_query,
        system_prompt=system_prompt,
        preferred_chain=["gemini", "qwen_local", "nvidia_lightning"],
        max_tokens=900,
        simulate_primary_failure=simulate_primary_failure,
    )

    if ai_res["ok"]:
        answer_text = ai_res["text"]
    else:
        # Fallback determinístico honesto baseado no dossiê bibliográfico persistido (nunca inventa!)
        relevant = [
            b for b in bibs
            if any(w in (b.author + " " + b.title + " " + b.thesis).lower() for w in clean_query.lower().split() if len(w) > 3)
        ] or list(bibs[:2])
        snippets = "\n".join(
            f"- **{b.author} — {b.title}** ({b.consulted_edition}): {b.thesis} Leitura dirigida: {b.directed_reading} *(Ressalva: {b.edition_caveat})*"
            for b in relevant
        )
        answer_text = (
            "Os provedores de IA generativa estão temporariamente indisponíveis; segue a síntese direta da base documental verificada do concurso:\n\n"
            + snippets
        )

    return {
        "grounded": True,
        "gap_detected": False,
        "gap": None,
        "prompt_injection_sanitized": len(inj) > 0,
        "answer": answer_text,
        "citations": [f"{b.author} — {b.title} ({b.consulted_edition})" for b in bibs],
        "provider_telemetry": {
            "provider": ai_res.get("provider") or "deterministic_dossier_fallback",
            "model": ai_res.get("model") or "moy_verified_dossier",
            "fallback_used": ai_res.get("fallback_used", True),
            "latency_ms": ai_res.get("latency_ms", 0),
            "attempts": ai_res.get("attempts", []),
        },
    }


async def record_error_notebook_entry(
    db: AsyncSession,
    *,
    user_id: UUID,
    exam_id: Optional[UUID],
    question: Question,
    selected_option: str,
    assertion_judgments: Optional[Dict[str, bool]] = None,
    simulated_exam_attempt_id: Optional[UUID] = None,
    user_error_reason: Optional[str] = None,
) -> ErrorNotebookEntry:
    """
    Registra automaticamente o erro no Caderno de Erros enriquecido (Etapa 7.8)
    com agenda de revisões em 24h, 72h e 7 dias.
    """
    meta = question.taxonomic_metadata or {}
    assertions = meta.get("assertions") or []
    diag = classify_student_answer(
        selected_option=selected_option,
        correct_option=question.correct_option,
        assertions=assertions,
        assertion_judgments=assertion_judgments,
    )

    now = datetime.now(timezone.utc)
    missed = diag["missed_assertions"]
    falsifier = None
    reformulated = None
    if missed and assertions:
        for a in assertions:
            if a.get("label") in missed:
                falsifier = f"Assertiva {a['label']}: {a.get('justification') or a.get('text')}"
                reformulated = f"Reescreva em forma verdadeira a proposição {a['label']} à luz de {question.source_reference}: '{a.get('text')}'"
                break
    elif assertions:
        falsifier = f"Revisar o subconjunto correto {meta.get('correct_subset_label') or question.correct_option} em {question.source_reference}."
        reformulated = f"Julgue novamente cada assertiva (I–{assertions[-1].get('label')}) antes de consultar as letras."

    entry = ErrorNotebookEntry(
        user_id=user_id,
        exam_id=exam_id or question.exam_id,
        question_id=question.id,
        simulated_exam_attempt_id=simulated_exam_attempt_id,
        axis_code=meta.get("axis_code"),
        author_name=question.source_reference.split(",")[0][:120] if question.source_reference else None,
        concept_name=meta.get("topic_title") or question.cognitive_skill,
        selected_option=selected_option,
        correct_option=question.correct_option,
        missed_assertions=missed,
        error_type=diag["error_classification"],
        falsifier_predicate=falsifier,
        user_error_reason=user_error_reason,
        justification=question.justification,
        reformulated_assertion=reformulated,
        next_review_24h=now + timedelta(hours=24),
        next_review_72h=now + timedelta(hours=72),
        next_review_7d=now + timedelta(days=7),
        review_stage="24h",
    )
    db.add(entry)
    await db.flush()
    return entry


async def generate_grounded_simulation(
    db: AsyncSession,
    *,
    user_id: UUID,
    exam_id: UUID,
    title: Optional[str] = None,
    question_count: int = 6,
    axis_codes: Optional[List[str]] = None,
    duration_minutes: int = 60,
) -> Dict[str, Any]:
    """
    Etapa 7.4: Geração de novos simulados fundamentados no edital, bibliografia aprovada e DNA histórico.
    - Nunca gera sem fontes bibliográficas aprovadas (bloqueia com motivo e lacuna acionável).
    - Valida cada questão selecionada/gerada via camada adversarial antes de compor o simulado.
    """
    profile = (
        await db.execute(
            select(ContestIntelligenceProfile).where(ContestIntelligenceProfile.exam_id == exam_id)
        )
    ).scalar_one_or_none()
    if not profile:
        return {
            "ok": False,
            "blocked_reason": "CONTEST_PROFILE_MISSING",
            "message": "Não há perfil estratégico aprovado para este concurso. Carregue o edital e a bibliografia primeiro.",
        }

    bibs = (
        await db.execute(select(BibliographySource).where(BibliographySource.profile_id == profile.id))
    ).scalars().all()
    if not bibs:
        return {
            "ok": False,
            "blocked_reason": "INSUFFICIENT_BIBLIOGRAPHY",
            "message": "Lacuna acionável: não existem fontes bibliográficas aprovadas para fundamentar um novo simulado.",
        }

    # Seleciona questões aprovadas e não anuladas do banco do concurso (priorizando eixos pedidos e questões com erro recente)
    q_stmt = select(Question).where(access.reusable_question(user_id), await access.practice_scope(db, user_id, exam_id, historical_bank=True)).where(
        Question.exam_id == exam_id,
        Question.is_annulled == False,  # noqa: E712
        Question.review_status == "approved",
    ).order_by(Question.question_number_in_paper.asc())
    all_qs = (await db.execute(q_stmt)).scalars().all()

    if axis_codes:
        axis_set = {c.upper() for c in axis_codes}
        filtered = [q for q in all_qs if (q.taxonomic_metadata or {}).get("axis_code", "").upper() in axis_set]
    else:
        filtered = list(all_qs)

    if not filtered:
        return {
            "ok": False,
            "blocked_reason": "NO_APPROVED_QUESTIONS_FOR_SCOPE",
            "message": "Não existem questões aprovadas e verificadas para os eixos selecionados.",
        }

    # Prioriza questões erradas pelo usuário para recuperação ativa, completando com variedade por eixo
    err_q_ids = set(
        (
            await db.execute(
                select(ErrorNotebookEntry.question_id).where(
                    ErrorNotebookEntry.user_id == user_id,
                    ErrorNotebookEntry.exam_id == exam_id,
                )
            )
        ).scalars().all()
    )
    prioritized = sorted(filtered, key=lambda q: (0 if q.id in err_q_ids else 1, q.question_number_in_paper or 999))
    selected = prioritized[: max(1, min(question_count, len(prioritized)))]

    # Re-valida adversarialmente todas as questões do simulado antes de persistir
    validated_ids: List[str] = []
    for q in selected:
        meta = q.taxonomic_metadata or {}
        rep = validate_question_adversarially(
            statement=q.statement,
            options=q.options_json or [],
            correct_option=q.correct_option,
            justification=q.justification,
            source_reference=q.source_reference,
            assertions=meta.get("assertions") or None,
            require_exhaustive_combinatorial=bool(meta.get("assertions")),
        )
        if rep.verdict == "approved":
            validated_ids.append(str(q.id))

    if not validated_ids:
        return {
            "ok": False,
            "blocked_reason": "ADVERSARIAL_VALIDATION_BLOCKED",
            "message": "Todas as questões candidatas foram bloqueadas na validação adversarial.",
        }

    snapshot = await access.authorial_snapshot(db, user_id, exam_id)
    if (not snapshot or snapshot["position_id"] != str(profile.position_id)
            or not snapshot["notice_id"] or snapshot["state"] != "VALIDATED"):
        return {"ok": False, "blocked_reason": "SYLLABUS_PENDING_VALIDATION",
                "message": "O contexto do cargo requer validação."}
    snap_id = UUID(snapshot["snapshot_id"])
    sim_title = title or f"Simulado Fundamentado ({len(validated_ids)} questões) — {profile.edital_number}"
    sim = SimulatedExam(
        ssot_snapshot_id=snap_id,
        user_id=user_id,
        exam_id=exam_id,
        title=sim_title,
        total_questions=len(validated_ids),
        duration_minutes=duration_minutes,
        question_ids=validated_ids,
        question_format="combinatoria",
        answers_draft={},
        assertion_judgments_draft={},
        status="not_started",
        elapsed_seconds=0,
    )
    db.add(sim)
    await db.commit()
    await db.refresh(sim)

    return {
        "ok": True,
        "simulated_exam_id": str(sim.id),
        "title": sim.title,
        "total_questions": sim.total_questions,
        "duration_minutes": sim.duration_minutes,
        "grounded_sources": [f"{b.author} — {b.title} ({b.consulted_edition})" for b in bibs],
        "adversarial_verified_count": len(validated_ids),
    }


async def _plan_topics(db, exam_id, snapshot):
    from sqlalchemy import or_, tuple_
    from app.models.exam import PositionDiscipline as Link
    pairs = [(UUID(d["id"]), UUID(t["id"]))
             for d in snapshot["official_facts"].get("validated_disciplines", [])
             for t in d.get("topics", []) if t.get("validation_status") == "VALIDATED"]
    notice = UUID(snapshot["notice_id"])
    position = UUID(snapshot["position_id"])
    # An authorial revision plan may use only already approved questions in
    # the enrolled collection. It does not consume a pending document.
    approved = select(Question.id).where(
        access.reusable_question(None), Question.exam_id == exam_id,
        Question.ssot_snapshot_id == UUID(snapshot["snapshot_id"]),
        Question.discipline_id == Discipline.id, Question.topic_id == Topic.id,
        Question.taxonomic_metadata["question_origin"].as_string() == "inedita_autoral",
        Question.review_status == "approved").correlate(Discipline, Topic).exists()
    stmt = (select(Discipline.id, Topic.id)
            .join(Topic, Topic.discipline_id == Discipline.id)
            .join(Link, Link.discipline_id == Discipline.id)
            .where(Link.exam_id == exam_id, Link.notice_id == notice, Link.position_id == position,
                   Discipline.notice_id == notice, Discipline.validation_status == "VALIDATED",
                   Topic.validation_status == "VALIDATED", approved,
                   or_(Topic.scope_position_id == position,
                       Topic.scope_position_id.is_(None) & (Link.validation_status == "VALIDATED")),
                   tuple_(Discipline.id, Topic.id).in_(pairs))
            .order_by(Discipline.order_index, Topic.order_index, Topic.id))
    return (await db.execute(stmt)).all()


async def generate_four_week_study_plan_ufrn(
    db: AsyncSession,
    *,
    user_id: UUID,
    exam_id: UUID,
    session_minutes: int = 120,
    days_per_week: int = 5,
) -> Dict[str, Any]:
    """
    Etapa 7.7: Cria/atualiza o plano de estudos de 4 ciclos semanais com sessões de 120 min
    (45 leitura analítica + 30 contrastes + 30 questões/recuperação ativa + 15 caderno de erros)
    e revisões em 24h, 72h e 7 dias.
    """
    profile = (
        await db.execute(
            select(ContestIntelligenceProfile).where(ContestIntelligenceProfile.exam_id == exam_id)
        )
    ).scalar_one_or_none()
    if not profile:
        raise ValueError("Perfil estratégico não encontrado para o concurso.")

    plan_tpl = profile.study_plan_template or {}
    cycles = plan_tpl.get("cycles") or []

    # Calcula divisão proporcional ao tempo ajustável do estudante
    scale = max(0.5, min(2.0, session_minutes / 120.0))
    breakdown = [
        {"block": "Leitura analítica", "minutes": round(45 * scale)},
        {"block": "Contrastes conceituais", "minutes": round(30 * scale)},
        {"block": "Questões e recuperação ativa", "minutes": round(30 * scale)},
        {"block": "Caderno de erros", "minutes": round(15 * scale)},
    ]

    # Desativa planos anteriores do mesmo concurso/usuário para evitar duplicidade confusa
    snapshot = await access.authorial_snapshot(db, user_id, exam_id)
    if (not snapshot or snapshot["position_id"] != str(profile.position_id)
            or not snapshot["notice_id"] or snapshot["state"] != "VALIDATED"):
        return {"ok": False, "blocked_reason": "SYLLABUS_PENDING_VALIDATION",
                "message": "O contexto do cargo requer validação."}
    snap_id = UUID(snapshot["snapshot_id"])
    plan_disc_topics = await _plan_topics(db, exam_id, snapshot)
    if not plan_disc_topics:
        return {"ok": False, "blocked_reason": "SYLLABUS_PENDING_VALIDATION",
                "message": "Nenhum tópico validado para o cargo."}
    old_plans = (
        await db.execute(
            select(StudyPlan).where(
                StudyPlan.user_id == user_id,
                StudyPlan.exam_id == exam_id,
                StudyPlan.is_active == True,  # noqa: E712
            )
        )
    ).scalars().all()
    for op_plan in old_plans:
        op_plan.is_active = False

    plan = StudyPlan(
        ssot_snapshot_id=snap_id,
        notice_id=UUID(snapshot["notice_id"]),
        user_id=user_id,
        exam_id=exam_id,
        position_id=profile.position_id,
        title=f"Plano autoral de 4 ciclos — {profile.edital_number}",
        hours_per_day=round(session_minutes / 60.0, 2),
        days_per_week=days_per_week,
        is_active=True,
    )
    db.add(plan)
    await db.flush()

    start_day = date.today()
    items_created = 0
    for c in cycles:
        week_num = int(c.get("week", 1))
        week_start = start_day + timedelta(days=(week_num - 1) * 7)
        for day_offset in range(min(days_per_week, 5)):
            item_date = week_start + timedelta(days=day_offset)
            is_didactic_day = day_offset == min(days_per_week, 5) - 1
            title = (
                f"Ciclo {week_num} (Didática): {c.get('didactic_product')}"
                if is_didactic_day
                else f"Ciclo {week_num} — Dia {day_offset + 1}: {c.get('written_focus')}"
            )
            db.add(
                StudyPlanItem(
                    study_plan_id=plan.id,
                    discipline_id=plan_disc_topics[items_created % len(plan_disc_topics)][0] if plan_disc_topics else None,
                    topic_id=plan_disc_topics[items_created % len(plan_disc_topics)][1] if plan_disc_topics else None,
                    target_date=item_date,
                    item_type="revision" if is_didactic_day else "theory",
                    title=(title[:200] + f" [{session_minutes}m | rev 24h/72h/7d]"),
                    allocated_minutes=session_minutes,
                    is_completed=False,
                )
            )
            items_created += 1

    await db.commit()
    return {
        "study_plan_id": str(plan.id),
        "title": plan.title,
        "session_minutes": session_minutes,
        "days_per_week": days_per_week,
        "breakdown": breakdown,
        "spaced_reviews_hours": [24, 72, 168],
        "items_created": items_created,
    }


async def get_external_board_coverage_for_hack_de_banca(
    db: AsyncSession,
    *,
    board_name: Optional[str],
    discipline_name: Optional[str] = None,
    institution_name: Optional[str] = None,
    user_id: Optional[UUID] = None,
    exam_id: Optional[UUID] = None,
) -> Dict[str, Any]:
    """
    Etapa QG-01: Alimenta o protocolo permanente Hack de Banca com contagem histórica
    real da API das Questões (/questoes/contagem — 0 questões consumidas da cota!).
    Preserva rigorosamente a distinção epistemológica (evidencia | inferencia | hipotese | lacuna)
    e jamais converte frequência observada em probabilidade garantida de cobrança futura.
    """
    from app.services.question_gateway.base import CanonicalSearchFilters, ProviderError
    from app.services.question_gateway.gateway_service import question_gateway_service
    from app.services.question_gateway.taxonomy_mapper import resolve_taxonomy_entity

    board_match = await resolve_taxonomy_entity(db, "api_das_questoes", "banca", board_name) if board_name else None
    subj_match = await resolve_taxonomy_entity(db, "api_das_questoes", "materia", discipline_name) if discipline_name else None
    inst_match = await resolve_taxonomy_entity(db, "api_das_questoes", "instituicao", institution_name) if institution_name else None

    filters = CanonicalSearchFilters(
        banca_ids=[board_match.provider_entity_id] if (board_match and board_match.provider_entity_id) else None,
        materia_ids=[subj_match.provider_entity_id] if (subj_match and subj_match.provider_entity_id) else None,
        instituicao_ids=[inst_match.provider_entity_id] if (inst_match and inst_match.provider_entity_id) else None,
        anulada=False,
    )

    if not any([filters.banca_ids, filters.materia_ids, filters.instituicao_ids]):
        return {
            "provider": "api_das_questoes",
            "status": "lacuna",
            "epistemic_classification": "lacuna",
            "sample_size": 0,
            "limitations": "Nenhuma entidade SSOT compatível mapeada no provedor externo.",
            "taxonomy_resolution": {
                "board": board_match.__dict__ if board_match else None,
                "subject": subj_match.__dict__ if subj_match else None,
                "institution": inst_match.__dict__ if inst_match else None,
            },
        }

    try:
        by_topic = await question_gateway_service.count_questions(
            db,
            filters,
            agrupar_por="topico" if filters.materia_ids else "materia",
            feature_origin="raiox_banca",
            user_id=user_id,
            exam_id=exam_id,
        )
        epistemic = "evidencia" if by_topic.total >= 15 else ("hipotese" if by_topic.total > 0 else "lacuna")
        return {
            "provider": "api_das_questoes",
            "status": "ok",
            "epistemic_classification": epistemic,
            "sample_size": by_topic.total,
            "grouped_by": by_topic.agrupado_por,
            "incidence_groups": [g.__dict__ for g in by_topic.grupos[:20]],
            "questions_quota_charged": 0,
            "limitations": (
                "Frequência histórica observada no acervo comercial externo; não representa probabilidade garantida "
                "de cobrança futura e não substitui edital nem bibliografia oficial."
            ),
            "taxonomy_resolution": {
                "board": board_match.__dict__ if board_match else None,
                "subject": subj_match.__dict__ if subj_match else None,
                "institution": inst_match.__dict__ if inst_match else None,
            },
        }
    except ProviderError as err:
        return {
            "provider": "api_das_questoes",
            "status": f"unavailable:{err.code}",
            "epistemic_classification": "lacuna",
            "sample_size": 0,
            "limitations": err.message,
        }
