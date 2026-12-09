"""
OLIVIO AI — ETAPA 01/12 — SUÍTE DE TESTES DE INTEGRAÇÃO SSOT (T01 a T16)

Executa contra o PostgreSQL real (com isolamento completo por UUIDs de teste e limpeza
em blocos `finally`, preservando 100% dos dados reais de estudantes e concursos).

Cenários obrigatórios cobertos:
- T01: Concurso com um único cargo
- T02: Concurso com múltiplos cargos (Contador, Administrador, Analista de TI)
- T03: Disciplinas compartilhadas (Língua Portuguesa) acessíveis apenas aos cargos vinculados
- T04: Disciplinas exclusivas (Contabilidade Pública, Programação) sem exposição cruzada
- T05: Especialidades diferentes separadas (inclusive tópicos com scope_position_id)
- T06: Cargo pertencente a outro concurso rejeitado (422 / ValueError)
- T07: Cargo não selecionado não autoriza preparação contextualizada (fail-closed)
- T08: Snapshot geral com cargo pendente não autoriza o cargo específico
- T09: Dados legados sem evidências (mesmo com >= 2 tópicos) não são validados (NC-04)
- T10: Disciplina cadastrada sem validação não libera conteúdo programático (NC-05)
- T11: Material privado (MATERIAL_ESTUDO) não integra a SSOT oficial
- T12: Concurso com 50 cargos — isolamento consistente sem mistura ou omissão
- T13: Versões documentais diferentes (v1 vs v2) recuperam a versão aplicável ao cargo
- T14: Reprocessamento idempotente — sem duplicidades e com preservação de histórico
- T15: Processamento concorrente — serialização via advisory lock sem snapshots inconsistentes
- T16: Preservação de dados legados e registros de estudantes após migração 011
"""

from __future__ import annotations

import asyncio
import hashlib
import uuid
from typing import Any, Dict, List, Optional

import pytest
from fastapi import HTTPException
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import settings
from app.models.document import Document, DocumentChunk, DocumentStatusEnum

_test_engine = create_async_engine(settings.DATABASE_URL, poolclass=NullPool, echo=False)
AsyncSessionLocal = async_sessionmaker(
    bind=_test_engine, class_=AsyncSession, expire_on_commit=False, autoflush=False
)
from app.models.exam import (
    Discipline,
    Exam,
    ExamBoard,
    ExamNotice,
    ExamPosition,
    PositionDiscipline,
    Topic,
)
from app.services.ssot_engine import (
    DisciplineScopeTypeEnum,
    InfoValidationStatusEnum,
    enforce_module_readiness,
    ensure_ssot_schema,
    get_latest_ssot_snapshot,
    link_discipline_to_position,
    validate_and_consolidate_ssot,
)


async def _create_official_doc(
    db,
    exam_id: uuid.UUID,
    title: str,
    corpus_text: str,
    doc_category: str = "EDITAL_PRINCIPAL",
) -> Document:
    uid_hex = uuid.uuid4().hex
    owner_id = (await db.execute(text("SELECT id FROM users LIMIT 1"))).scalar_one()
    doc = Document(
        user_id=owner_id,
        exam_id=exam_id,
        title=title,
        original_filename=f"{uid_hex}.pdf",
        storage_path=f"/tmp/test_ssot_{uid_hex}.pdf",
        file_type="pdf",
        file_size_bytes=len(corpus_text.encode("utf-8")),
        sha256_hash=hashlib.sha256(f"{uid_hex}:{corpus_text}".encode("utf-8")).hexdigest(),
        status=DocumentStatusEnum.COMPLETED,
        total_pages=1,
        total_chunks=1,
        metadata_payload={"doc_category": doc_category},
    )
    db.add(doc)
    await db.flush()
    chunk = DocumentChunk(
        document_id=doc.id,
        qdrant_point_id=str(uuid.uuid4()),
        chunk_index=0,
        page_number=1,
        text_content=corpus_text,
        token_count_estimate=len(corpus_text.split()),
    )
    db.add(chunk)
    await db.flush()
    return doc


async def _create_exam_bundle(
    db,
    title_suffix: str,
    notice_number: str = "001/2026",
    version_sequence: int = 1,
) -> Dict[str, Any]:
    board = ExamBoard(
        name=f"Banca Teste {title_suffix} {uuid.uuid4().hex[:6]}",
    )
    db.add(board)
    await db.flush()

    exam = Exam(
        title=f"Concurso Teste SSOT {title_suffix}",
        organization=f"Orgao Teste {title_suffix}",
        year=2026,
        state="RN",
        board_id=board.id,
    )
    db.add(exam)
    await db.flush()

    notice = ExamNotice(
        exam_id=exam.id,
        notice_number=notice_number,
        version_sequence=version_sequence,
        original_file_path=f"/tmp/test_notice_{uuid.uuid4().hex}.pdf",
    )
    db.add(notice)
    await db.flush()
    return {"board": board, "exam": exam, "notice": notice}


async def _cleanup_exam(exam_id: uuid.UUID, board_id: Optional[uuid.UUID] = None) -> None:
    async with AsyncSessionLocal() as db:
        await db.execute(text("DELETE FROM exam_ssot_snapshots WHERE exam_id = :eid"), {"eid": exam_id})
        await db.execute(text("DELETE FROM exam_provenance_records WHERE exam_id = :eid"), {"eid": exam_id})
        await db.execute(text("DELETE FROM exam_document_dependencies WHERE exam_id = :eid"), {"eid": exam_id})
        await db.execute(text("DELETE FROM exam_conflicts WHERE exam_id = :eid"), {"eid": exam_id})
        await db.execute(text("DELETE FROM position_disciplines WHERE exam_id = :eid"), {"eid": exam_id})
        await db.execute(text("DELETE FROM documents WHERE exam_id = :eid"), {"eid": exam_id})
        await db.execute(text("DELETE FROM exams WHERE id = :eid"), {"eid": exam_id})
        if board_id:
            await db.execute(text("DELETE FROM exam_boards WHERE id = :bid"), {"bid": board_id})
        await db.commit()


@pytest.mark.asyncio
async def test_t01_single_position_exam():
    """T01 — Concurso com um único cargo: informações corretamente associadas e validadas."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T01")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            doc = await _create_official_doc(
                db,
                exam.id,
                "Edital 001/2026 — Único Cargo",
                "EDITAL 001/2026. Cargo: Auditor Fiscal. Conteúdo Programático: "
                "Direito Tributário: Obrigação tributária, Crédito tributário, Lançamento.",
            )
            pos = ExamPosition(
                notice_id=notice.id,
                title="Auditor Fiscal",
                position_code="AUD-01",
                area="Fiscal",
                validation_status=InfoValidationStatusEnum.VALIDATED.value,
            )
            db.add(pos)
            await db.flush()

            disc = Discipline(
                notice_id=notice.id,
                name="Direito Tributário",
                weight=2.0,
                validation_status=InfoValidationStatusEnum.VALIDATED.value,
                evidence_document_id=doc.id,
                evidence_page=1,
            )
            db.add(disc)
            await db.flush()

            db.add(Topic(discipline_id=disc.id, title="Obrigação tributária", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id))
            db.add(Topic(discipline_id=disc.id, title="Crédito tributário", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id))
            await db.flush()

            await link_discipline_to_position(
                db,
                exam_id=exam.id,
                notice_id=notice.id,
                position_id=pos.id,
                discipline_id=disc.id,
                scope_type=DisciplineScopeTypeEnum.SPECIFIC.value,
                validation_status=InfoValidationStatusEnum.VALIDATED.value,
                evidence_document_id=doc.id,
                evidence_page=1,
            )
            await db.commit()

            snap = await validate_and_consolidate_ssot(db, exam.id, position_id=pos.id, notice_id=notice.id)
            assert snap["has_validated_syllabus"] is True
            assert snap["position_id"] == str(pos.id)
            assert [d["name"] for d in snap["official_facts"]["validated_disciplines"]] == ["Direito Tributário"]
            assert snap["readiness_matrix"]["cronograma"]["allowed"] is True
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t02_t03_t04_multi_position_shared_and_exclusive_disciplines():
    """
    T02 — Concurso com múltiplos cargos (Contador, Administrador, Analista de TI)
    T03 — Disciplinas compartilhadas (Língua Portuguesa) acessíveis apenas aos cargos vinculados
    T04 — Disciplinas exclusivas (Contabilidade Pública, Programação) sem exposição aos demais cargos
    """
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T02_T03_T04")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            doc = await _create_official_doc(
                db,
                exam.id,
                "Edital Multicargo 002/2026",
                "Conhecimentos Comuns a todos os cargos: Língua Portuguesa (Interpretação de Texto, Sintaxe). "
                "Cargo Contador: Contabilidade Pública (MCASP, Balanço Orçamentário). "
                "Cargo Administrador: Administração Geral (Teoria Geral da Administração, Gestão de Pessoas). "
                "Cargo Analista de Tecnologia da Informação: Programação (Estruturas de Dados, Algoritmos).",
            )

            pos_cont = ExamPosition(notice_id=notice.id, title="Contador", position_code="C01", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            pos_adm = ExamPosition(notice_id=notice.id, title="Administrador", position_code="C02", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            pos_ti = ExamPosition(notice_id=notice.id, title="Analista de Tecnologia da Informação", position_code="C03", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            db.add_all([pos_cont, pos_adm, pos_ti])
            await db.flush()

            d_port = Discipline(notice_id=notice.id, name="Língua Portuguesa", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            d_cont = Discipline(notice_id=notice.id, name="Contabilidade Pública", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            d_adm = Discipline(notice_id=notice.id, name="Administração Geral", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            d_prog = Discipline(notice_id=notice.id, name="Programação", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            db.add_all([d_port, d_cont, d_adm, d_prog])
            await db.flush()

            # Shared: Língua Portuguesa -> all 3 positions
            for p in (pos_cont, pos_adm, pos_ti):
                await link_discipline_to_position(
                    db, exam_id=exam.id, notice_id=notice.id, position_id=p.id, discipline_id=d_port.id,
                    scope_type=DisciplineScopeTypeEnum.COMMON_ALL.value,
                    validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
                )
            # Exclusive links
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos_cont.id, discipline_id=d_cont.id,
                scope_type=DisciplineScopeTypeEnum.SPECIFIC.value,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos_adm.id, discipline_id=d_adm.id,
                scope_type=DisciplineScopeTypeEnum.SPECIFIC.value,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos_ti.id, discipline_id=d_prog.id,
                scope_type=DisciplineScopeTypeEnum.SPECIFIC.value,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            await db.commit()

            snap_cont = await validate_and_consolidate_ssot(db, exam.id, position_id=pos_cont.id, notice_id=notice.id)
            snap_adm = await validate_and_consolidate_ssot(db, exam.id, position_id=pos_adm.id, notice_id=notice.id)
            snap_ti = await validate_and_consolidate_ssot(db, exam.id, position_id=pos_ti.id, notice_id=notice.id)

            names_cont = {d["name"] for d in snap_cont["official_facts"]["validated_disciplines"]}
            names_adm = {d["name"] for d in snap_adm["official_facts"]["validated_disciplines"]}
            names_ti = {d["name"] for d in snap_ti["official_facts"]["validated_disciplines"]}

            # T02 & T03: Shared present in all 3
            assert "Língua Portuguesa" in names_cont
            assert "Língua Portuguesa" in names_adm
            assert "Língua Portuguesa" in names_ti

            # T04: Exclusive strictly isolated
            assert names_cont == {"Língua Portuguesa", "Contabilidade Pública"}
            assert names_adm == {"Língua Portuguesa", "Administração Geral"}
            assert names_ti == {"Língua Portuguesa", "Programação"}
            assert "Programação" not in names_cont
            assert "Contabilidade Pública" not in names_ti
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t05_different_specialties_isolated():
    """T05 — Especialidades diferentes: conteúdos e tópicos específicos separados."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T05")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            doc = await _create_official_doc(
                db,
                exam.id,
                "Edital Especialidades 005/2026",
                "Cargo Médico Especialidade Cardiologia: Clínica Médica (Eletrocardiograma e Arritmias). "
                "Cargo Médico Especialidade Pediatria: Clínica Médica (Puericultura e Vacinação Infantil).",
            )
            pos_cardio = ExamPosition(
                notice_id=notice.id, title="Médico", position_code="MED-01",
                area="Saúde", specialty="Cardiologia",
                validation_status=InfoValidationStatusEnum.VALIDATED.value,
            )
            pos_pedia = ExamPosition(
                notice_id=notice.id, title="Médico", position_code="MED-02",
                area="Saúde", specialty="Pediatria",
                validation_status=InfoValidationStatusEnum.VALIDATED.value,
            )
            db.add_all([pos_cardio, pos_pedia])
            await db.flush()

            d_clin = Discipline(
                notice_id=notice.id, name="Clínica Médica",
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            db.add(d_clin)
            await db.flush()

            t_cardio = Topic(
                discipline_id=d_clin.id, title="Eletrocardiograma e Arritmias",
                scope_position_id=pos_cardio.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            t_pedia = Topic(
                discipline_id=d_clin.id, title="Puericultura e Vacinação Infantil",
                scope_position_id=pos_pedia.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            db.add_all([t_cardio, t_pedia])
            await db.flush()

            for p in (pos_cardio, pos_pedia):
                await link_discipline_to_position(
                    db, exam_id=exam.id, notice_id=notice.id, position_id=p.id, discipline_id=d_clin.id,
                    scope_type=DisciplineScopeTypeEnum.SPECIALTY_SPECIFIC.value,
                    validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
                )
            await db.commit()

            snap_c = await validate_and_consolidate_ssot(db, exam.id, position_id=pos_cardio.id, notice_id=notice.id)
            snap_p = await validate_and_consolidate_ssot(db, exam.id, position_id=pos_pedia.id, notice_id=notice.id)

            topics_c = snap_c["official_facts"]["validated_disciplines"][0]["topics"]
            topics_p = snap_p["official_facts"]["validated_disciplines"][0]["topics"]

            assert snap_c["official_facts"]["position_specialty"] == "Cardiologia"
            assert snap_p["official_facts"]["position_specialty"] == "Pediatria"
            assert [t["title"] for t in topics_c] == ["Eletrocardiograma e Arritmias"]
            assert [t["title"] for t in topics_p] == ["Puericultura e Vacinação Infantil"]
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t06_position_from_another_exam_rejected():
    """T06 — Cargo pertencente a outro concurso: associação e validação rejeitadas."""
    exam1_id = board1_id = exam2_id = board2_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b1 = await _create_exam_bundle(db, "T06_A")
            b2 = await _create_exam_bundle(db, "T06_B")
            exam1_id, board1_id = b1["exam"].id, b1["board"].id
            exam2_id, board2_id = b2["exam"].id, b2["board"].id

            doc1 = await _create_official_doc(db, exam1_id, "Edital A", "Direito Penal")
            pos_b = ExamPosition(notice_id=b2["notice"].id, title="Cargo do Concurso B")
            disc_a = Discipline(notice_id=b1["notice"].id, name="Direito Penal", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc1.id)
            db.add_all([pos_b, disc_a])
            await db.flush()
            await db.commit()

            # 1. link_discipline_to_position must reject cross-exam position
            with pytest.raises(ValueError, match="não pertence"):
                await link_discipline_to_position(
                    db, exam_id=exam1_id, notice_id=b1["notice"].id,
                    position_id=pos_b.id, discipline_id=disc_a.id,
                    validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc1.id,
                )

            # 2. validate_and_consolidate_ssot must reject cross-exam position
            with pytest.raises(ValueError, match="não pertence"):
                await validate_and_consolidate_ssot(db, exam1_id, position_id=pos_b.id)

            # 3. enforce_module_readiness must raise HTTP 422 POSITION_EXAM_MISMATCH
            with pytest.raises(HTTPException) as exc_info:
                await enforce_module_readiness(db, exam1_id, "cronograma", position_id=pos_b.id)
            assert exc_info.value.status_code == 422
            assert exc_info.value.detail["code"] == "POSITION_EXAM_MISMATCH"
    finally:
        if exam1_id:
            await _cleanup_exam(exam1_id, board1_id)
        if exam2_id:
            await _cleanup_exam(exam2_id, board2_id)


@pytest.mark.asyncio
async def test_t07_no_position_selected_blocks_contextual_prep():
    """T07 — Cargo não selecionado: não utiliza conteúdos de cargo arbitrário (fail-closed)."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T07")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            doc = await _create_official_doc(db, exam.id, "Edital T07", "Cargo: Engenheiro. Disciplina: Estruturas.")
            pos = ExamPosition(notice_id=notice.id, title="Engenheiro", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            disc = Discipline(notice_id=notice.id, name="Estruturas", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            db.add_all([pos, disc])
            await db.flush()
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos.id, discipline_id=disc.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            await db.commit()

            # Validating exam without position_id produces general snapshot that does NOT authorize cronograma
            gen_snap = await validate_and_consolidate_ssot(db, exam.id, position_id=None, notice_id=notice.id)
            assert gen_snap["has_validated_syllabus"] is False
            assert gen_snap["readiness_matrix"]["cronograma"]["allowed"] is False

            with pytest.raises(HTTPException) as exc_info:
                await enforce_module_readiness(db, exam.id, "cronograma", position_id=None)
            assert exc_info.value.status_code == 422
            assert exc_info.value.detail["code"] == "POSITION_SELECTION_REQUIRED"
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t08_general_snapshot_does_not_authorize_pending_position():
    """T08 — Snapshot geral + Cargo A validado, Cargo B pendente: Cargo B permanece bloqueado."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T08")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            doc = await _create_official_doc(db, exam.id, "Edital T08", "Cargo A: Estatística Aplicada.")
            pos_a = ExamPosition(notice_id=notice.id, title="Cargo A Validado", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            pos_b = ExamPosition(notice_id=notice.id, title="Cargo B Pendente", validation_status=InfoValidationStatusEnum.PENDING.value)
            disc_a = Discipline(notice_id=notice.id, name="Estatística Aplicada", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            db.add_all([pos_a, pos_b, disc_a])
            await db.flush()
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos_a.id, discipline_id=disc_a.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            await db.commit()

            # Compute general snapshot and Cargo A snapshot
            await validate_and_consolidate_ssot(db, exam.id, position_id=None, notice_id=notice.id)
            snap_a = await validate_and_consolidate_ssot(db, exam.id, position_id=pos_a.id, notice_id=notice.id)
            assert snap_a["has_validated_syllabus"] is True

            # Cargo B has no validated links -> must NOT inherit general or Cargo A
            snap_b = await get_latest_ssot_snapshot(db, exam.id, position_id=pos_b.id, notice_id=notice.id, auto_compute=True)
            assert snap_b["position_id"] == str(pos_b.id)
            assert snap_b["has_validated_syllabus"] is False
            assert snap_b["official_facts"]["validated_disciplines"] == []

            with pytest.raises(HTTPException) as exc_info:
                await enforce_module_readiness(db, exam.id, "cronograma", position_id=pos_b.id)
            assert exc_info.value.status_code == 422
            assert exc_info.value.detail["code"] == "SYLLABUS_PENDING_VALIDATION"
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t09_legacy_data_without_evidence_never_validated():
    """T09 — Dados legados sem evidências (mesmo com 5 tópicos) nunca são validados (NC-04)."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T09")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            # No official documents! Legacy discipline with 5 topics and LEGACY_UNVERIFIED status
            pos = ExamPosition(notice_id=notice.id, title="Cargo Legado")
            disc = Discipline(
                notice_id=notice.id,
                name="Direito Administrativo Legado",
                validation_status=InfoValidationStatusEnum.LEGACY_UNVERIFIED.value,
                evidence_document_id=None,
            )
            db.add_all([pos, disc])
            await db.flush()
            for i in range(5):
                db.add(Topic(discipline_id=disc.id, title=f"Tópico Legado {i+1}", validation_status=InfoValidationStatusEnum.LEGACY_UNVERIFIED.value))
            await db.flush()

            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos.id, discipline_id=disc.id,
                validation_status=InfoValidationStatusEnum.LEGACY_UNVERIFIED.value,
                evidence_document_id=None,
            )
            await db.commit()

            snap = await validate_and_consolidate_ssot(db, exam.id, position_id=pos.id, notice_id=notice.id)
            assert snap["has_validated_syllabus"] is False
            assert snap["official_facts"]["validated_disciplines"] == []
            assert snap["readiness_matrix"]["cronograma"]["allowed"] is False
            assert snap["official_facts"]["unverified_disciplines_count"] == 1
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t10_unvalidated_discipline_does_not_unlock_syllabus():
    """T10 — Disciplina cadastrada no banco sem validação não libera conteúdo programático (NC-05)."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T10")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            doc = await _create_official_doc(db, exam.id, "Edital T10", "Edital de abertura com disciplina candidata Economia.")
            pos = ExamPosition(notice_id=notice.id, title="Economista")
            disc = Discipline(
                notice_id=notice.id,
                name="Economia",
                validation_status=InfoValidationStatusEnum.CANDIDATE.value,
                evidence_document_id=doc.id,
            )
            db.add_all([pos, disc])
            await db.flush()
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos.id, discipline_id=disc.id,
                validation_status=InfoValidationStatusEnum.PENDING.value,
                evidence_document_id=doc.id,
            )
            await db.commit()

            snap = await validate_and_consolidate_ssot(db, exam.id, position_id=pos.id, notice_id=notice.id)
            assert snap["has_validated_syllabus"] is False
            assert snap["readiness_matrix"]["edital_verticalizado"]["allowed"] is False
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t11_private_material_never_promoted_to_official_ssot():
    """T11 — Material privado (MATERIAL_ESTUDO) não integra a SSOT oficial compartilhada."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T11")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            private_doc = await _create_official_doc(
                db, exam.id, "Apostila Privada do Aluno",
                "Apostila particular: Arquitetura de Computadores e Sistemas Operacionais.",
                doc_category="MATERIAL_ESTUDO",
            )
            pos = ExamPosition(notice_id=notice.id, title="Técnico de TI")
            disc = Discipline(
                notice_id=notice.id,
                name="Arquitetura de Computadores",
                validation_status=InfoValidationStatusEnum.CANDIDATE.value,
            )
            db.add_all([pos, disc])
            await db.flush()
            await db.commit()

            # Linking with private material as official evidence must fail
            with pytest.raises(ValueError, match="Material privado"):
                await link_discipline_to_position(
                    db, exam_id=exam.id, notice_id=notice.id, position_id=pos.id, discipline_id=disc.id,
                    validation_status=InfoValidationStatusEnum.VALIDATED.value,
                    evidence_document_id=private_doc.id,
                )

            # Even consolidating the exam ignores MATERIAL_ESTUDO completely
            snap = await validate_and_consolidate_ssot(db, exam.id, position_id=pos.id, notice_id=notice.id)
            assert snap["has_validated_syllabus"] is False
            assert snap["official_facts"]["official_documents_count"] == 0
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t12_exam_with_50_positions_no_mixing_or_omission():
    """T12 — Concurso com 50 cargos: estrutura consistente, sem mistura ou omissão."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T12_50CARGOS")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            corpus_lines = ["Conhecimento Comum: Legislação Institucional."]
            for i in range(1, 51):
                corpus_lines.append(f"Cargo {i:02d}: Disciplina Exclusiva C{i:02d}.")
            doc = await _create_official_doc(db, exam.id, "Edital 50 Cargos", "\n".join(corpus_lines))

            d_common = Discipline(
                notice_id=notice.id, name="Legislação Institucional",
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            db.add(d_common)
            await db.flush()

            positions: List[ExamPosition] = []
            for i in range(1, 51):
                p = ExamPosition(
                    notice_id=notice.id, title=f"Cargo {i:02d}", position_code=f"P{i:02d}",
                    validation_status=InfoValidationStatusEnum.VALIDATED.value,
                )
                d_exc = Discipline(
                    notice_id=notice.id, name=f"Disciplina Exclusiva C{i:02d}",
                    validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
                )
                db.add_all([p, d_exc])
                await db.flush()
                await link_discipline_to_position(
                    db, exam_id=exam.id, notice_id=notice.id, position_id=p.id, discipline_id=d_common.id,
                    scope_type=DisciplineScopeTypeEnum.COMMON_ALL.value,
                    validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
                )
                await link_discipline_to_position(
                    db, exam_id=exam.id, notice_id=notice.id, position_id=p.id, discipline_id=d_exc.id,
                    scope_type=DisciplineScopeTypeEnum.SPECIFIC.value,
                    validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
                )
                positions.append(p)
            await db.commit()

            # Verify sample across start, middle, end + total count (50 positions)
            assert len(positions) == 50
            for idx in (0, 12, 24, 37, 49):
                p = positions[idx]
                expected_exc = f"Disciplina Exclusiva C{idx+1:02d}"
                snap = await validate_and_consolidate_ssot(db, exam.id, position_id=p.id, notice_id=notice.id)
                disc_names = {d["name"] for d in snap["official_facts"]["validated_disciplines"]}
                assert snap["has_validated_syllabus"] is True
                assert disc_names == {"Legislação Institucional", expected_exc}
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t13_different_document_versions_isolated():
    """T13 — Versões documentais diferentes (v1 vs v2): recuperação da versão aplicável ao cargo."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T13", notice_number="010/2026", version_sequence=1)
            exam, notice_v1, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            notice_v2 = ExamNotice(
                exam_id=exam.id,
                notice_number="010/2026-RET1",
                version_sequence=2,
                original_file_path=f"/tmp/test_notice_{uuid.uuid4().hex}.pdf",
            )
            db.add(notice_v2)
            await db.flush()

            doc = await _create_official_doc(
                db, exam.id, "Edital + Retificação",
                "Versão 1: Direito Civil Antigo. Versão 2 Retificada: Direito Digital Atualizado.",
            )
            pos_v1 = ExamPosition(notice_id=notice_v1.id, title="Analista Jurídico", position_code="AJ-01", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            pos_v2 = ExamPosition(notice_id=notice_v2.id, title="Analista Jurídico", position_code="AJ-01", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            d_v1 = Discipline(notice_id=notice_v1.id, name="Direito Civil Antigo", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            d_v2 = Discipline(notice_id=notice_v2.id, name="Direito Digital Atualizado", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            db.add_all([pos_v1, pos_v2, d_v1, d_v2])
            await db.flush()

            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice_v1.id, position_id=pos_v1.id, discipline_id=d_v1.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice_v2.id, position_id=pos_v2.id, discipline_id=d_v2.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            await db.commit()

            snap_v1 = await validate_and_consolidate_ssot(db, exam.id, position_id=pos_v1.id, notice_id=notice_v1.id)
            snap_v2 = await validate_and_consolidate_ssot(db, exam.id, position_id=pos_v2.id, notice_id=notice_v2.id)

            assert snap_v1["document_version"] == 1
            assert [d["name"] for d in snap_v1["official_facts"]["validated_disciplines"]] == ["Direito Civil Antigo"]
            assert snap_v2["document_version"] == 2
            assert [d["name"] for d in snap_v2["official_facts"]["validated_disciplines"]] == ["Direito Digital Atualizado"]

            fetched_v1 = await get_latest_ssot_snapshot(db, exam.id, position_id=pos_v1.id, notice_id=notice_v1.id, auto_compute=False)
            fetched_v2 = await get_latest_ssot_snapshot(db, exam.id, position_id=pos_v2.id, notice_id=notice_v2.id, auto_compute=False)
            assert fetched_v1["notice_id"] == str(notice_v1.id)
            assert fetched_v2["notice_id"] == str(notice_v2.id)
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t14_reprocessing_idempotent_no_duplicates():
    """T14 — Reprocessamento: ausência de duplicidades em position_disciplines e preservação de histórico."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T14")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            doc = await _create_official_doc(db, exam.id, "Edital T14", "Arquivologia e Gestão Documental.")
            pos = ExamPosition(notice_id=notice.id, title="Arquivista", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            disc = Discipline(notice_id=notice.id, name="Arquivologia", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            db.add_all([pos, disc])
            await db.flush()

            # Re-link twice (must upsert without duplicates)
            l1 = await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos.id, discipline_id=disc.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            l2 = await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos.id, discipline_id=disc.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            assert l1.id == l2.id
            await db.commit()

            count_links = (
                await db.execute(
                    text("SELECT count(*) FROM position_disciplines WHERE notice_id = :nid AND position_id = :pid"),
                    {"nid": notice.id, "pid": pos.id},
                )
            ).scalar()
            assert count_links == 1

            s1 = await validate_and_consolidate_ssot(db, exam.id, position_id=pos.id, notice_id=notice.id, trigger="run_1")
            s2 = await validate_and_consolidate_ssot(db, exam.id, position_id=pos.id, notice_id=notice.id, trigger="run_2")
            assert s1["ssot_version"] == 1
            assert s2["ssot_version"] == 2
            assert len(s2["official_facts"]["validated_disciplines"]) == 1
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t15_concurrent_consolidation_serialized_cleanly():
    """T15 — Processamento concorrente: ausência de snapshots inconsistentes ou versões conflitantes."""
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ssot_schema(db)
            b = await _create_exam_bundle(db, "T15")
            exam, notice, board = b["exam"], b["notice"], b["board"]
            exam_id, board_id = exam.id, board.id

            doc = await _create_official_doc(db, exam.id, "Edital T15", "Auditoria Governamental.")
            pos = ExamPosition(notice_id=notice.id, title="Auditor", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            disc = Discipline(notice_id=notice.id, name="Auditoria Governamental", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            db.add_all([pos, disc])
            await db.flush()
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos.id, discipline_id=disc.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            await db.commit()
            pos_id, notice_id = pos.id, notice.id

        async def _worker(idx: int) -> int:
            async with AsyncSessionLocal() as sdb:
                res = await validate_and_consolidate_ssot(
                    sdb, exam_id, position_id=pos_id, notice_id=notice_id, trigger=f"concurrent_{idx}"
                )
                return int(res["ssot_version"])

        versions = await asyncio.gather(_worker(1), _worker(2), _worker(3))
        assert sorted(versions) == [1, 2, 3]
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t16_migration_preserves_existing_student_and_exam_data():
    """T16 — Migração de dados legados: preserva usuários, matrículas, questões e mantém legados como LEGACY_UNVERIFIED."""
    async with AsyncSessionLocal() as db:
        await ensure_ssot_schema(db)
        # Verify schema columns and tables from Alembic 011 exist
        cols_pd = (
            await db.execute(
                text(
                    "SELECT column_name FROM information_schema.columns "
                    "WHERE table_name = 'position_disciplines'"
                )
            )
        ).scalars().all()
        assert {"exam_id", "notice_id", "position_id", "discipline_id", "scope_type", "validation_status", "evidence_document_id"}.issubset(set(cols_pd))

        # Verify existing production records were NOT wiped
        users_count = (await db.execute(text("SELECT count(*) FROM users"))).scalar() or 0
        exams_count = (await db.execute(text("SELECT count(*) FROM exams"))).scalar() or 0
        questions_count = (await db.execute(text("SELECT count(*) FROM questions"))).scalar() or 0
        assert users_count >= 1
        assert exams_count >= 1
        assert questions_count >= 1

        # Verify legacy disciplines without evidence are NOT falsely marked VALIDATED
        bad_validated = (
            await db.execute(
                text(
                    "SELECT count(*) FROM disciplines "
                    "WHERE validation_status = 'VALIDATED' AND evidence_document_id IS NULL"
                )
            )
        ).scalar() or 0
        assert bad_validated == 0
