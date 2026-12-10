"""
OLIVIO AI — ETAPA 01/12 — SUÍTE DE TESTES DE INTEGRAÇÃO SSOT (T01 a T16)

Executa somente contra um PostgreSQL descartável local, com usuários e dados sintéticos.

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
from datetime import datetime, timezone
import hashlib
from io import BytesIO
import os
from pathlib import Path
import subprocess
import sys
from types import SimpleNamespace
from unittest.mock import AsyncMock
import uuid
from typing import Any, Dict, List, Optional

import pytest
import pytest_asyncio
import httpx
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory
from fastapi import HTTPException
from reportlab.pdfgen import canvas
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.database import Base
from app.core.database import get_db
from app.api.deps import get_current_user
from app.main import app
from app.models.document import Document, DocumentChunk, DocumentStatusEnum
from app.models.user import User
from app.models.question import Question, QuestionTypeEnum
from app.services.catalog_pipeline import catalog_pipeline_service
from app.services import document_research_agent
from app.services import contest_dna_service
from app.services.qdrant_client import qdrant_service

test_url = os.environ.get("SSOT_TEST_DATABASE_URL")
database = make_url(test_url) if test_url else None
if (
    os.environ.get("ENVIRONMENT") != "test"
    or test_url != os.environ.get("DATABASE_URL")
    or database is None
    or database.drivername != "postgresql+asyncpg"
    or database.host != "127.0.0.1"
    or database.database != "olivio_ci"
    or database.username != "olivio_ci"
    or database.query
):
    raise pytest.UsageError(
        "Configure DATABASE_URL and SSOT_TEST_DATABASE_URL with the same disposable "
        "loopback PostgreSQL URL for olivio_ci and set ENVIRONMENT=test."
    )

_test_engine = create_async_engine(database, poolclass=NullPool, echo=False)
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

_test_owner_id = uuid.uuid4()


def _prepare_orm_schema(connection):
    Base.metadata.create_all(connection)
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "alembic"))
    scripts = ScriptDirectory.from_config(config)
    with Operations.context(MigrationContext.configure(connection)):
        for revision in ("011", "012", "013"):
            scripts.get_revision(revision).module.upgrade()


@pytest_asyncio.fixture(scope="module", autouse=True)
async def synthetic_document_owner():
    async with _test_engine.begin() as connection:
        await connection.run_sync(_prepare_orm_schema)
    async with AsyncSessionLocal() as db:
        db.add(
            User(
                id=_test_owner_id,
                email=f"ssot-{_test_owner_id.hex}@example.test",
                full_name="Estudante sintético do SSOT",
                hashed_password="unused",
            )
        )
        await db.commit()
    try:
        yield
    finally:
        async with AsyncSessionLocal() as db:
            owner = await db.get(User, _test_owner_id)
            if owner is not None:
                await db.delete(owner)
                await db.commit()
        await _test_engine.dispose()


async def _create_official_doc(
    db,
    exam_id: uuid.UUID,
    title: str,
    corpus_text: str,
    doc_category: str = "EDITAL_PRINCIPAL",
    *,
    notice_id: Optional[uuid.UUID] = None,
) -> Document:
    if notice_id is None:
        notice_id = (
            await db.execute(select(ExamNotice.id).where(ExamNotice.exam_id == exam_id))
        ).scalar_one()
    uid_hex = uuid.uuid4().hex
    doc = Document(
        user_id=_test_owner_id,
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
        metadata_payload={
            "doc_category": doc_category,
            "notice_id": str(notice_id),
            "is_shared_catalog": doc_category in {"EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"},
        },
        official_notice_id=notice_id if doc_category in {"EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"} else None,
        official_verification_status="verified" if doc_category in {"EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"} else "pending",
        official_verification_method="reviewed_source" if doc_category in {"EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"} else None,
        official_source_url="https://fixture.example/notices/synthetic.pdf" if doc_category in {"EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"} else None,
        official_verified_at=datetime.now(timezone.utc) if doc_category in {"EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"} else None,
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


def _synthetic_pdf(pages: List[str]) -> bytes:
    output = BytesIO()
    pdf = canvas.Canvas(output, pagesize=(612, 792))
    for page in pages:
        text_obj = pdf.beginText(54, 740)
        text_obj.setFont("Helvetica", 11)
        for line in page.splitlines():
            text_obj.textLine(line)
        pdf.drawText(text_obj)
        pdf.showPage()
    pdf.save()
    return output.getvalue()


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

            doc = await _create_official_doc(
                db, exam.id, "Edital T08", "Cargo A: Estatística Aplicada. Probabilidade."
            )
            pos_a = ExamPosition(notice_id=notice.id, title="Cargo A Validado", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            pos_b = ExamPosition(notice_id=notice.id, title="Cargo B Pendente", validation_status=InfoValidationStatusEnum.PENDING.value)
            disc_a = Discipline(notice_id=notice.id, name="Estatística Aplicada", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id)
            db.add_all([pos_a, pos_b, disc_a])
            await db.flush()
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice.id, position_id=pos_a.id, discipline_id=disc_a.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            db.add(Topic(
                discipline_id=disc_a.id, title="Probabilidade",
                validation_status=InfoValidationStatusEnum.VALIDATED.value,
                evidence_document_id=doc.id, scope_position_id=pos_a.id,
                evidence_page=1, evidence_excerpt="Cargo A: Estatística Aplicada. Probabilidade.",
            ))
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
            misclassified_doc = await _create_official_doc(
                db, exam.id, "Apostila privada classificada como edital",
                "Material privado com conteúdo relacionado a Arquitetura de Computadores.",
                doc_category="MATERIAL_ESTUDO",
            )
            misclassified_doc.metadata_payload = {
                **misclassified_doc.metadata_payload,
                "doc_category": "EDITAL_PRINCIPAL",
                "is_shared_catalog": True,
            }
            misclassified_doc.official_notice_id = notice.id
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
            with pytest.raises(ValueError, match="Documento oficial"):
                await link_discipline_to_position(
                    db, exam_id=exam.id, notice_id=notice.id, position_id=pos.id, discipline_id=disc.id,
                    validation_status=InfoValidationStatusEnum.VALIDATED.value,
                    evidence_document_id=misclassified_doc.id,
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

            corpus_lines = ["Conhecimento Comum: Legislação Institucional. Normas institucionais."]
            for i in range(1, 51):
                corpus_lines.append(
                    f"Cargo {i:02d}: Disciplina Exclusiva C{i:02d}. Tópico exclusivo C{i:02d}."
                )
            doc = await _create_official_doc(db, exam.id, "Edital 50 Cargos", "\n".join(corpus_lines))

            d_common = Discipline(
                notice_id=notice.id, name="Legislação Institucional",
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc.id,
            )
            db.add(d_common)
            await db.flush()
            db.add(Topic(
                discipline_id=d_common.id, title="Normas institucionais",
                validation_status=InfoValidationStatusEnum.VALIDATED.value,
                evidence_document_id=doc.id, evidence_page=1,
                evidence_excerpt="Conhecimento Comum: Legislação Institucional. Normas institucionais.",
            ))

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
                db.add(Topic(
                    discipline_id=d_exc.id, title=f"Tópico exclusivo C{i:02d}",
                    validation_status=InfoValidationStatusEnum.VALIDATED.value,
                    evidence_document_id=doc.id, evidence_page=1,
                    evidence_excerpt=f"Cargo {i:02d}: Disciplina Exclusiva C{i:02d}. Tópico exclusivo C{i:02d}.",
                    scope_position_id=p.id,
                ))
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

            doc_v1 = await _create_official_doc(
                db, exam.id, "Edital", "Versão 1: Direito Civil Antigo.", notice_id=notice_v1.id,
            )
            doc_v2 = await _create_official_doc(
                db, exam.id, "Retificação", "Versão 2: Direito Digital Atualizado.", notice_id=notice_v2.id,
            )
            pos_v1 = ExamPosition(notice_id=notice_v1.id, title="Analista Jurídico", position_code="AJ-01", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            pos_v2 = ExamPosition(notice_id=notice_v2.id, title="Analista Jurídico", position_code="AJ-01", validation_status=InfoValidationStatusEnum.VALIDATED.value)
            d_v1 = Discipline(notice_id=notice_v1.id, name="Direito Civil Antigo", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc_v1.id)
            d_v2 = Discipline(notice_id=notice_v2.id, name="Direito Digital Atualizado", validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc_v2.id)
            db.add_all([pos_v1, pos_v2, d_v1, d_v2])
            await db.flush()

            with pytest.raises(ValueError, match="versão documental"):
                await link_discipline_to_position(
                    db, exam_id=exam.id, notice_id=notice_v2.id,
                    position_id=pos_v2.id, discipline_id=d_v2.id,
                    validation_status=InfoValidationStatusEnum.VALIDATED.value,
                    evidence_document_id=doc_v1.id,
                )

            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice_v1.id, position_id=pos_v1.id, discipline_id=d_v1.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc_v1.id,
            )
            await link_discipline_to_position(
                db, exam_id=exam.id, notice_id=notice_v2.id, position_id=pos_v2.id, discipline_id=d_v2.id,
                validation_status=InfoValidationStatusEnum.VALIDATED.value, evidence_document_id=doc_v2.id,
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
async def test_ingestion_links_only_topics_on_the_explicit_syllabus_page():
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            bundle = await _create_exam_bundle(db, "ponte documental")
            exam, notice, board = bundle["exam"], bundle["notice"], bundle["board"]
            exam_id, board_id = exam.id, board.id
            source = "Conteúdo programático\nCargo: Analista Técnico\nDisciplina: Estatística\nTópicos: Probabilidade\nFim do conteúdo programático"
            document = await _create_official_doc(db, exam.id, "Edital sintético", source)
            position = ExamPosition(notice_id=notice.id, title="Analista Técnico")
            discipline = Discipline(notice_id=notice.id, name="Estatística")
            db.add_all([position, discipline])
            await db.flush()
            accepted = Topic(discipline_id=discipline.id, title="Probabilidade")
            unsupported = Topic(discipline_id=discipline.id, title="Amostragem")
            db.add_all([accepted, unsupported])
            await db.flush()
            accepted_id = accepted.id
            count = await catalog_pipeline_service.link_verified_document_syllabus(
                db, notice, document, [position], [(1, source)],
            )
            assert count == 1
            snapshot = await validate_and_consolidate_ssot(db, exam.id, position_id=position.id)

            evidence = snapshot["official_facts"]["validated_disciplines"][0]["topics"]
            assert [topic["title"] for topic in evidence] == ["Probabilidade"]
            assert evidence[0]["evidence_page"] == 1
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "position_lines",
    [
        ["Cargo: Analista Técnico"],
        ["Cargo: Analista Técnico", "Cargo: Técnico Administrativo"],
    ],
)
async def test_real_pdf_upload_uses_canonical_pipeline_and_preserves_positions(monkeypatch, position_lines):
    """The HTTP upload parses real PDF bytes and keeps positions even without a syllabus."""
    exam_id = uuid.uuid4()
    suffix = uuid.uuid4().hex[:8]
    pdf_bytes = _synthetic_pdf([
        "UNIVERSIDADE TESTE",
        "EDITAL Nº 151/2026",
        *position_lines,
        "Este edital contem regras administrativas e requisitos dos cargos acima.",
    ])
    monkeypatch.setattr(
        contest_dna_service, "_extract_header_metadata_with_gemini",
        AsyncMock(return_value=({}, 0)),
    )
    monkeypatch.setattr(
        contest_dna_service, "_extract_positions_and_syllabus_with_gemini",
        AsyncMock(return_value=([], [], 0)),
    )
    monkeypatch.setattr(qdrant_service, "ensure_collection_exists", AsyncMock())
    monkeypatch.setattr(
        document_research_agent, "investigate_exam_official_sources",
        AsyncMock(return_value={"status": "synthetic-test-no-search"}),
    )
    previous_overrides = dict(app.dependency_overrides)
    try:
        async with AsyncSessionLocal() as db:
            owner = await db.get(User, _test_owner_id)
            exam = Exam(
                id=exam_id,
                title=f"Universidade Teste {suffix}",
                organization="UNIVERSIDADE TESTE",
                year=2026,
                is_active=True,
            )
            db.add(exam)
            await db.commit()

            async def db_override():
                yield db

            app.dependency_overrides[get_current_user] = lambda: owner
            app.dependency_overrides[get_db] = db_override
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                response = await client.post(
                    f"/api/v1/exams/{exam_id}/notices/upload",
                    data={"notice_number": "151/2026", "is_rectification": "false"},
                    files={"file": (f"synthetic-{suffix}.pdf", pdf_bytes, "application/pdf")},
                )
            assert response.status_code == 201, response.text
            notice_id = uuid.UUID(response.json()["id"])
            titles = set((await db.scalars(
                select(ExamPosition.title).where(ExamPosition.notice_id == notice_id)
            )).all())
            assert titles == set(position_lines_item.removeprefix("Cargo: ") for position_lines_item in position_lines)
            assert await db.scalar(select(func.count()).select_from(PositionDiscipline).where(
                PositionDiscipline.notice_id == notice_id
            )) == 0
            document = (await db.scalars(select(Document).where(
                Document.official_notice_id == notice_id
            ))).one()
            assert document.official_verification_status == "pending"
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
        await _cleanup_exam(exam_id)


@pytest.mark.asyncio
async def test_real_multipage_pdf_review_links_topics_to_each_position(monkeypatch):
    """A reviewed primary edital can contribute shared and specific topics across PDF pages."""
    exam_id = uuid.uuid4()
    suffix = uuid.uuid4().hex[:8]
    pdf_bytes = _synthetic_pdf([
        "UNIVERSIDADE TESTE",
        "EDITAL Nº 151/2026",
        "Cargo: Analista Técnico",
        "Cargo: Auditor",
        "O presente edital estabelece o concurso da Universidade Teste, edital numero 151/2026.",
        "Conteúdo programático",
        "Conteúdos comuns a todos os cargos",
        "Disciplina: Língua Portuguesa",
        "Tópicos: Interpretação de texto",
        "Cargo: Auditor",
        "Disciplina: Língua Portuguesa",
        "Tópicos: Interpretação de texto; Auditoria governamental",
        "Fim do conteúdo programático",
    ])
    monkeypatch.setattr(
        contest_dna_service, "_extract_header_metadata_with_gemini",
        AsyncMock(return_value=({}, 0)),
    )
    monkeypatch.setattr(
        contest_dna_service, "_extract_positions_and_syllabus_with_gemini",
        AsyncMock(return_value=([], [], 0)),
    )
    monkeypatch.setattr(qdrant_service, "ensure_collection_exists", AsyncMock())
    monkeypatch.setattr(
        document_research_agent, "investigate_exam_official_sources",
        AsyncMock(return_value={"status": "synthetic-test-no-search"}),
    )
    # review_document_origin imports the fetcher from the security module at call time.
    from app.services import document_security
    monkeypatch.setattr(
        document_security, "safe_fetch_pdf_from_url",
        AsyncMock(return_value=(pdf_bytes, "https://universidade.example/edital.pdf")),
    )
    previous_overrides = dict(app.dependency_overrides)
    try:
        async with AsyncSessionLocal() as db:
            owner = await db.get(User, _test_owner_id)
            db.add(Exam(
                id=exam_id, title=f"Universidade Teste {suffix}",
                organization="UNIVERSIDADE TESTE", year=2026, is_active=True,
            ))
            await db.commit()

            async def db_override():
                yield db

            app.dependency_overrides[get_current_user] = lambda: owner
            app.dependency_overrides[get_db] = db_override
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.post(
                    f"/api/v1/exams/{exam_id}/notices/upload",
                    data={"notice_number": "151/2026", "is_rectification": "false"},
                    files={"file": (f"multipage-{suffix}.pdf", pdf_bytes, "application/pdf")},
                )
            assert response.status_code == 201, response.text
            notice_id = uuid.UUID(response.json()["id"])
            document = (await db.scalars(select(Document).where(
                Document.official_notice_id == notice_id
            ))).one()
            assert document.official_verification_status == "pending"
            await catalog_pipeline_service.review_document_origin(
                db, exam_id=exam_id, document_id=document.id,
                reviewer_id=_test_owner_id,
                source_url="https://universidade.example/edital.pdf",
            )
            positions = (await db.scalars(select(ExamPosition).where(
                ExamPosition.notice_id == notice_id
            ))).all()
            by_title = {position.title: position for position in positions}
            assert set(by_title) == {"Analista Técnico", "Auditor"}
            analyst = await validate_and_consolidate_ssot(
                db, exam_id, position_id=by_title["Analista Técnico"].id, notice_id=notice_id,
            )
            auditor = await validate_and_consolidate_ssot(
                db, exam_id, position_id=by_title["Auditor"].id, notice_id=notice_id,
            )
            analyst_topics = {
                topic["title"] for discipline in analyst["official_facts"]["validated_disciplines"]
                for topic in discipline["topics"]
            }
            auditor_topics = {
                topic["title"] for discipline in auditor["official_facts"]["validated_disciplines"]
                for topic in discipline["topics"]
            }
            assert analyst_topics == {"Interpretação de texto"}
            assert auditor_topics == {"Interpretação de texto", "Auditoria governamental"}
            assert document.official_verification_status == "verified"
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
        await _cleanup_exam(exam_id)


@pytest.mark.asyncio
async def test_database_rejects_cross_notice_links_and_unverified_evidence():
    exam_a = exam_b = board_a = board_b = None
    try:
        async with AsyncSessionLocal() as db:
            bundle_a = await _create_exam_bundle(db, "integridade-A")
            bundle_b = await _create_exam_bundle(db, "integridade-B")
            exam_a, board_a = bundle_a["exam"].id, bundle_a["board"].id
            exam_b, board_b = bundle_b["exam"].id, bundle_b["board"].id
            position_a = ExamPosition(notice_id=bundle_a["notice"].id, title="Cargo A")
            position_b = ExamPosition(notice_id=bundle_b["notice"].id, title="Cargo B")
            discipline_b = Discipline(notice_id=bundle_b["notice"].id, name="Disciplina B")
            db.add_all([position_a, position_b, discipline_b])
            await db.flush()
            with pytest.raises(IntegrityError):
                async with db.begin_nested():
                    await db.execute(text("""
                        INSERT INTO position_disciplines
                            (id, exam_id, notice_id, position_id, discipline_id, scope_type, validation_status)
                        VALUES (:id, :exam, :notice, :position, :discipline, 'SPECIFIC', 'PENDING')
                    """), {
                        "id": uuid.uuid4(), "exam": exam_b, "notice": bundle_b["notice"].id,
                        "position": position_a.id, "discipline": discipline_b.id,
                    })

            pending = await _create_official_doc(
                db, exam_b, "Complemento ainda não verificado", "Edital complementar sintético.",
            )
            pending.official_verification_status = "pending"
            pending.official_verification_method = None
            pending.official_verified_at = None
            await db.flush()
            with pytest.raises(IntegrityError):
                async with db.begin_nested():
                    await db.execute(text("""
                        INSERT INTO position_disciplines
                            (id, exam_id, notice_id, position_id, discipline_id, scope_type,
                             validation_status, evidence_document_id)
                        VALUES (:id, :exam, :notice, :position, :discipline, 'SPECIFIC',
                                'VALIDATED', :document)
                    """), {
                        "id": uuid.uuid4(), "exam": exam_b, "notice": bundle_b["notice"].id,
                        "position": position_b.id, "discipline": discipline_b.id,
                        "document": pending.id,
                    })
    finally:
        if exam_a:
            await _cleanup_exam(exam_a, board_a)
        if exam_b:
            await _cleanup_exam(exam_b, board_b)


@pytest.mark.asyncio
async def test_research_records_and_updates_only_the_requested_notice(monkeypatch):
    discover = AsyncMock(return_value=[])
    monkeypatch.setattr(document_research_agent, "_discover_official_urls_via_public_search", discover)
    monkeypatch.setattr(document_research_agent, "detect_document_dependencies", lambda *args, **kwargs: [{
        "missing_info": "Programa sintético",
        "expected_doc_type": "PROGRAMA_PROVA",
    }])
    exam_id = board_id = None
    try:
        async with AsyncSessionLocal() as db:
            bundle = await _create_exam_bundle(db, "pesquisa", notice_number="fixture-v1")
            exam, notice, board = bundle["exam"], bundle["notice"], bundle["board"]
            exam_id, board_id = exam.id, board.id
            other = ExamNotice(
                exam_id=exam_id, notice_number="fixture-v2", version_sequence=2,
                original_file_path="/nonexistent/ssot-fixture.pdf",
            )
            db.add(other)
            await db.flush()
            await db.execute(text("""
                INSERT INTO exam_document_dependencies
                    (id, exam_id, notice_id, missing_info, expected_doc_type)
                VALUES (:id, :exam, :notice, 'Outra versão', 'PROGRAMA_PROVA')
            """), {"id": uuid.uuid4(), "exam": exam_id, "notice": other.id})
            await db.commit()

            result = await document_research_agent.investigate_exam_official_sources(
                db, exam_id, notice_id=notice.id,
            )

            assert result["ssot"]["notice_id"] == str(notice.id)
            assert discover.await_args.args[2] == "fixture-v1"
            rows = (await db.execute(text("""
                SELECT notice_id, resolution_status FROM exam_document_dependencies WHERE exam_id = :exam
            """), {"exam": exam_id})).all()
            assert dict(rows) == {notice.id: "NOT_FOUND", other.id: "OPEN"}
    finally:
        if exam_id:
            await _cleanup_exam(exam_id, board_id)


@pytest.mark.asyncio
async def test_t17_question_snapshot_cannot_cross_exam_or_position_scope():
    """T17 — A FK válida para snapshot não autoriza associação de outro concurso/cargo."""
    exam_a = board_a = exam_b = board_b = None
    try:
        async with AsyncSessionLocal() as db:
            a = await _create_exam_bundle(db, "T17-A")
            b = await _create_exam_bundle(db, "T17-B")
            exam_a, board_a = a["exam"].id, a["board"].id
            exam_b, board_b = b["exam"].id, b["board"].id
            pos_a = ExamPosition(notice_id=a["notice"].id, title="Cargo A", validation_status="VALIDATED")
            pos_b = ExamPosition(notice_id=b["notice"].id, title="Cargo B", validation_status="VALIDATED")
            db.add_all([pos_a, pos_b])
            await db.commit()
            snapshot_a = await validate_and_consolidate_ssot(
                db, exam_a, position_id=pos_a.id, notice_id=a["notice"].id
            )
            await validate_and_consolidate_ssot(
                db, exam_b, position_id=pos_b.id, notice_id=b["notice"].id
            )
            db.add(Question(
                exam_id=exam_b,
                ssot_snapshot_id=uuid.UUID(snapshot_a["snapshot_id"]),
                question_type=QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
                difficulty_level=3,
                statement="Questão sintética incompatível com o snapshot.",
                options_json=[], correct_option="A", justification="Fixture",
                distractor_explanations={}, source_reference="fixture",
                cognitive_skill="teste", taxonomic_metadata={}, review_status="approved",
            ))
            with pytest.raises(IntegrityError):
                await db.commit()
            await db.rollback()
    finally:
        if exam_a:
            await _cleanup_exam(exam_a, board_a)
        if exam_b:
            await _cleanup_exam(exam_b, board_b)


@pytest.mark.asyncio
async def test_t16_migration_preserves_existing_student_and_exam_data():
    """T16 — Upgrade de instalação já na revisão 009 preserva amostra acadêmica sintética."""
    name = f"olivio_ci_migration_{uuid.uuid4().hex}"
    admin = create_async_engine(database, isolation_level="AUTOCOMMIT", poolclass=NullPool)
    migration_url = database.set(database=name)
    engine = create_async_engine(migration_url, poolclass=NullPool)
    backend = Path(__file__).resolve().parents[1]
    env = {**os.environ, "DATABASE_URL": migration_url.render_as_string(hide_password=False)}
    database_created = False

    async def upgrade(revision):
        await asyncio.to_thread(
            subprocess.run,
            [sys.executable, "-m", "alembic", "upgrade", revision],
            cwd=backend,
            env=env,
            check=True,
        )

    async def downgrade(revision):
        await asyncio.to_thread(
            subprocess.run,
            [sys.executable, "-m", "alembic", "downgrade", revision],
            cwd=backend,
            env=env,
            check=True,
        )

    try:
        async with admin.connect() as connection:
            await connection.execute(text(f"CREATE DATABASE {name}"))
        database_created = True
        await upgrade("009")
        async with engine.begin() as connection:
            for statement in (
                "INSERT INTO users (id, email, hashed_password, full_name) VALUES "
                "('00000000-0000-0000-0000-000000000001', 'migration@example.test', 'unused', 'Estudante sintético')",
                "INSERT INTO exams (id, title, organization, year) VALUES "
                "('00000000-0000-0000-0000-000000000002', 'Concurso sintético', 'Fixture', 2000)",
                "INSERT INTO exam_notices (id, exam_id, notice_number, original_file_path) VALUES "
                "('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', 'fixture', 'fixture.pdf')",
                "INSERT INTO disciplines (id, notice_id, name) VALUES "
                "('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003', 'Disciplina sintética')",
                "INSERT INTO questions (id, exam_id, discipline_id, statement, correct_option, justification, source_reference) VALUES "
                "('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000002', "
                "'00000000-0000-0000-0000-000000000004', 'Questão sintética', 'A', 'Fixture', 'Fixture')",
                "INSERT INTO study_plans (id, user_id, exam_id, title) VALUES "
                "('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000001', "
                "'00000000-0000-0000-0000-000000000002', 'Plano sintético legado')",
                "INSERT INTO question_attempts (id, user_id, question_id, selected_option, is_correct) VALUES "
                "('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000001', "
                "'00000000-0000-0000-0000-000000000005', 'A', TRUE)",
                "INSERT INTO access_entitlements "
                "(id, user_id, access_type, starts_at, expires_at, status, source, plan_code) VALUES "
                "('00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000001', "
                "'subscription', now(), now() + interval '30 days', 'active', 'synthetic-test', 'fixture-plan')",
            ):
                await connection.execute(text(statement))
            await connection.execute(text("""
                CREATE TABLE user_exams (
                    id UUID PRIMARY KEY,
                    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
                    position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
                    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
                    custom_hours_per_day DOUBLE PRECISION NOT NULL DEFAULT 3.0,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
                )
            """))
            await connection.execute(text(
                "INSERT INTO user_exams (id, user_id, exam_id) VALUES "
                "('00000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000001', "
                "'00000000-0000-0000-0000-000000000002')"
            ))

        async with engine.connect() as connection:
            assert await connection.scalar(text("SELECT version_num FROM alembic_version")) == "009"
            assert await connection.scalar(text("SELECT plan_code FROM access_entitlements")) == "fixture-plan"
        # Simulates a deployed installation whose 009 revision is already recorded;
        # Alembic must start at 010 without attempting to add 009 columns again.
        await upgrade("010")

        sample_query = text("""
            SELECT u.id, u.email, e.id, e.title, n.id, d.id, q.id, q.statement
            FROM questions q JOIN exams e ON q.exam_id = e.id
            JOIN disciplines d ON q.discipline_id = d.id
            JOIN exam_notices n ON d.notice_id = n.id AND n.exam_id = e.id
            CROSS JOIN users u
        """)
        async with engine.connect() as connection:
            before = (await connection.execute(sample_query)).one()
            history_before = (await connection.execute(text("""
                SELECT p.title, a.selected_option, a.is_correct, e.plan_code, ue.is_primary
                FROM study_plans p
                JOIN question_attempts a ON a.user_id = p.user_id
                JOIN access_entitlements e ON e.user_id = p.user_id
                JOIN user_exams ue ON ue.user_id = p.user_id AND ue.exam_id = p.exam_id
            """))).one()
        await upgrade("011")
        async with engine.connect() as connection:
            assert (await connection.execute(sample_query)).one() == before
            assert (await connection.execute(text("""
                SELECT p.title, a.selected_option, a.is_correct, e.plan_code, ue.is_primary
                FROM study_plans p
                JOIN question_attempts a ON a.user_id = p.user_id
                JOIN access_entitlements e ON e.user_id = p.user_id
                JOIN user_exams ue ON ue.user_id = p.user_id AND ue.exam_id = p.exam_id
            """))).one() == history_before
            assert await connection.scalar(text("SELECT version_num FROM alembic_version")) == "011"
            assert await connection.scalar(text("SELECT validation_status FROM disciplines")) == "LEGACY_UNVERIFIED"
            assert await connection.scalar(text("SELECT to_regclass('position_disciplines') IS NOT NULL"))
        async with async_sessionmaker(engine)() as session:
            with pytest.raises(HTTPException) as exc:
                await ensure_ssot_schema(session)
            assert exc.value.status_code == 503
        await upgrade("012")
        async with async_sessionmaker(engine)() as session:
            with pytest.raises(HTTPException) as exc:
                await ensure_ssot_schema(session)
            assert exc.value.status_code == 503
        config = Config()
        config.set_main_option("script_location", str(backend / "alembic"))
        migration_module = ScriptDirectory.from_config(config).get_revision("013").module
        actual_op = migration_module.op

        class FailAfterPartialDDL:
            def __init__(self):
                self.executions = 0

            def execute(self, *args, **kwargs):
                result = actual_op.execute(*args, **kwargs)
                self.executions += 1
                if self.executions == 2:
                    raise RuntimeError("synthetic migration interruption")
                return result

            def __getattr__(self, name):
                return getattr(actual_op, name)

        def inject_migration_failure(sync_connection):
            migration_module.op = FailAfterPartialDDL()
            try:
                with Operations.context(MigrationContext.configure(sync_connection)):
                    migration_module.upgrade()
            finally:
                migration_module.op = actual_op

        with pytest.raises(RuntimeError, match="synthetic migration interruption"):
            async with engine.begin() as connection:
                await connection.run_sync(inject_migration_failure)
        async with engine.connect() as connection:
            assert await connection.scalar(text("SELECT version_num FROM alembic_version")) == "012"
            assert await connection.scalar(text("""
                SELECT NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'documents' AND column_name = 'official_verification_status'
                )
            """)) is True
        await upgrade("013")
        async with async_sessionmaker(engine)() as session:
            await ensure_ssot_schema(session)
        async with engine.connect() as connection:
            assert (await connection.execute(sample_query)).one() == before
            assert await connection.scalar(text("SELECT version_num FROM alembic_version")) == "013"
            assert await connection.scalar(text("SELECT count(*) FROM questions")) == 1
        await downgrade("012")
        await upgrade("013")
        async with engine.connect() as connection:
            assert await connection.scalar(text("SELECT version_num FROM alembic_version")) == "013"
            assert (await connection.execute(sample_query)).one() == before
    finally:
        await engine.dispose()
        try:
            if database_created:
                async with admin.connect() as connection:
                    await connection.execute(text(f"DROP DATABASE {name}"))
        finally:
            await admin.dispose()
