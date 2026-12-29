"""
Endpoints da Jornada Inteligente de Preparação e DNA do Concurso — Moy IA.
"""
from __future__ import annotations

import asyncio
import json
import uuid
from typing import Annotated, Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import or_, select, text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.services.admin_rbac import require_admin_user
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.catalog import UserExam
from app.models.exam import Exam, ExamNotice, ExamPosition
from app.models.user import User, UserRoleEnum
from app.services.access_control import access_control_service
from app.services.contest_dna_service import (
    _upsert_user_journey,
    ensure_journey_schema,
    ingest_edital_document,
    run_dna_enrichment_pipeline,
    select_position_and_trigger_dna,
)
from app.services.document_security import (
    MAX_PDF_SIZE_BYTES,
    TRIAL_PDF_SIZE_BYTES,
    get_storage_metrics,
    run_safe_temp_cleanup,
    safe_fetch_pdf_from_url,
)
from app.services.ssot_engine import get_latest_ssot_snapshot

router = APIRouter()


def _require_admin(user: User) -> None:
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role_str != "admin" and user.role != UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores autorizados.",
        )


class IngestUrlRequest(BaseModel):
    url: str = Field(..., min_length=10, max_length=1200)


class SelectPositionJourneyRequest(BaseModel):
    exam_id: uuid.UUID
    position_id: uuid.UUID


class DiagnosticRequest(BaseModel):
    hours_per_day: float = Field(default=2.0, ge=0.5, le=16.0)
    available_days: List[str] = Field(default_factory=lambda: ["Seg", "Ter", "Qua", "Qui", "Sex"])
    perceived_level: str = Field(default="intermediario", max_length=40)
    previous_experience: str = Field(default="alguma", max_length=60)
    study_preference: str = Field(default="equilibrado", max_length=60)
    difficult_disciplines: List[str] = Field(default_factory=list)


class CleanupRunRequest(BaseModel):
    dry_run: bool = True
    completed_retention_hours: int = Field(default=24, ge=1, le=720)
    failed_retention_hours: int = Field(default=72, ge=1, le=720)


class ReprocessRequest(BaseModel):
    stage: Optional[str] = Field(default=None, description="position | xray | materials | coverage | None (todos)")


@router.get("/state")
async def get_journey_state(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Retorna o estado retomável da jornada do usuário e decide se o modal inicial deve aparecer."""
    await ensure_journey_schema(db)

    journey = (
        await db.execute(
            sa_text("SELECT * FROM user_onboarding_journeys WHERE user_id = :uid LIMIT 1"),
            {"uid": str(current_user.id)},
        )
    ).mappings().first()

    has_user_exam = (
        await db.execute(select(UserExam).where(UserExam.user_id == current_user.id).limit(1))
    ).scalars().first() is not None

    modal_dismissed = bool(journey["modal_dismissed"]) if journey else False
    onboarding_completed = bool(journey["onboarding_completed"]) if journey else False
    current_step = journey["current_step"] if journey else ("ready" if has_user_exam else "choose_source")

    # Regra: exibe automaticamente apenas para usuário sem concurso configurado e que não fechou o modal
    should_show_modal = (not has_user_exam) and (not modal_dismissed) and (not onboarding_completed)

    dna_status = None
    if journey and journey.get("dna_id"):
        dna_status = (
            await db.execute(
                sa_text("SELECT status FROM contest_dna WHERE id = :id"),
                {"id": str(journey["dna_id"])},
            )
        ).scalar_one_or_none()

    return {
        "should_show_modal": should_show_modal,
        "modal_dismissed": modal_dismissed,
        "onboarding_completed": onboarding_completed or has_user_exam,
        "has_active_exam": has_user_exam,
        "current_step": current_step,
        "dna_id": str(journey["dna_id"]) if (journey and journey.get("dna_id")) else None,
        "dna_status": dna_status,
        "exam_id": str(journey["exam_id"]) if (journey and journey.get("exam_id")) else None,
        "position_id": str(journey["position_id"]) if (journey and journey.get("position_id")) else None,
        "steps_progress": (journey["steps_progress_json"] or {}) if journey else {},
        "diagnostic": (journey["diagnostic_json"] or {}) if journey else {},
    }


@router.post("/dismiss-modal")
async def dismiss_journey_modal(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Registra que o usuário fechou o modal inicial para não reexibi-lo a cada login."""
    await ensure_journey_schema(db)
    await _upsert_user_journey(db, current_user.id, modal_dismissed=True)
    await db.commit()
    return {"dismissed": True}


@router.post("/ingest-pdf")
async def ingest_edital_pdf(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    file: UploadFile = File(...),
) -> Dict[str, Any]:
    """Recebe upload de edital em PDF, valida segurança, deduplica por SHA-256 e identifica os cargos."""
    access = await access_control_service.evaluate_user_access(db, current_user)
    if not access.get("has_access"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seu período de acesso está expirado. Ative um plano para enviar novos editais.",
        )

    is_trial = access.get("state") == "TRIAL_ACTIVE"
    max_bytes = TRIAL_PDF_SIZE_BYTES if is_trial else MAX_PDF_SIZE_BYTES

    data = await file.read()
    try:
        return await ingest_edital_document(
            db=db,
            user=current_user,
            pdf_bytes=data,
            filename=file.filename or "edital.pdf",
            source_url=None,
            max_bytes=max_bytes,
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Não foi possível processar o edital neste momento: {str(exc)[:180]}",
        )


@router.post("/ingest-url")
async def ingest_edital_url(
    body: IngestUrlRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Recupera PDF oficial de um link com proteção SSRF, deduplica por SHA-256 e identifica os cargos."""
    access = await access_control_service.evaluate_user_access(db, current_user)
    if not access.get("has_access"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seu período de acesso está expirado. Ative um plano para importar novos editais.",
        )

    is_trial = access.get("state") == "TRIAL_ACTIVE"
    max_bytes = TRIAL_PDF_SIZE_BYTES if is_trial else MAX_PDF_SIZE_BYTES

    try:
        pdf_bytes, filename = await safe_fetch_pdf_from_url(body.url, max_bytes=max_bytes)
        return await ingest_edital_document(
            db=db,
            user=current_user,
            pdf_bytes=pdf_bytes,
            filename=filename,
            source_url=body.url.strip(),
            max_bytes=max_bytes,
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Não foi possível obter o PDF do endereço informado: {str(exc)[:180]}",
        )


@router.get("/available-exams")
async def list_available_exams_for_journey(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    search: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    """Lista concursos já processados no Moy IA com seus respectivos cargos para seleção direta."""
    stmt = (
        select(Exam)
        .where(Exam.is_active == True)
        .options(
            selectinload(Exam.board),
            selectinload(Exam.notices).selectinload(ExamNotice.positions),
        )
        .order_by(Exam.created_at.desc())
        .limit(40)
    )
    if search and search.strip():
        s = f"%{search.strip()}%"
        stmt = stmt.where(or_(Exam.title.ilike(s), Exam.organization.ilike(s)))

    exams = (await db.execute(stmt)).scalars().all()
    out: List[Dict[str, Any]] = []
    from app.api.v1.endpoints.context import _is_selectable_position, _position_context_fields
    for ex in exams:
        latest_notice = max(ex.notices, key=lambda n: n.version_sequence) if ex.notices else None
        positions = [
            _position_context_fields(p)
            for p in (latest_notice.positions if latest_notice else [])
            if _is_selectable_position(p)
        ]
        if not positions:
            continue
        out.append(
            {
                "id": str(ex.id),
                "title": ex.title,
                "organization": ex.organization,
                "board_name": ex.board.name if ex.board else "Não informada",
                "year": ex.year,
                "state": ex.state or "BR",
                "positions": positions,
            }
        )
    return {"exams": out}


@router.post("/select-position")
async def select_position_journey(
    body: SelectPositionJourneyRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Seleciona o cargo, valida vínculo e elegibilidade, ativa o contexto global e dispara/reutiliza o DNA do Concurso."""
    from app.api.v1.endpoints.context import _is_selectable_position
    ex_res = await db.execute(
        select(Exam)
        .where(Exam.id == body.exam_id)
        .options(selectinload(Exam.notices).selectinload(ExamNotice.positions))
    )
    exam = ex_res.scalars().first()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Concurso não encontrado.")
    latest_notice = max(exam.notices, key=lambda n: n.version_sequence) if exam.notices else None
    matched = next(
        (
            p for p in (latest_notice.positions if latest_notice else [])
            if p.id == body.position_id and _is_selectable_position(p)
        ),
        None,
    )
    if not matched:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O cargo selecionado não pertence à versão vigente deste edital ou não está elegível para seleção.",
        )
    return await select_position_and_trigger_dna(
        db=db,
        user=current_user,
        exam_id=body.exam_id,
        position_id=body.position_id,
    )


@router.post("/diagnostic")
async def save_user_diagnostic(
    body: DiagnosticRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Salva diagnóstico inicial opcional do candidato (Camada Individual)."""
    await ensure_journey_schema(db)
    await _upsert_user_journey(
        db,
        current_user.id,
        diagnostic=body.model_dump(),
        onboarding_completed=True,
    )
    await db.commit()
    return {"saved": True, "diagnostic": body.model_dump()}


@router.get("/dna/current")
async def get_current_contest_dna(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Retorna o DNA do Concurso consolidado para o edital/cargo ativo do usuário."""
    await ensure_journey_schema(db)

    ue = (
        await db.execute(
            select(UserExam)
            .where(UserExam.user_id == current_user.id, UserExam.is_primary == True)
            .limit(1)
        )
    ).scalars().first()
    if not ue:
        return {"has_dna": False}

    if not ue.position_id:
        return {"has_dna": False, "status": "POSITION_SELECTION_REQUIRED", "syllabus_tree": []}

    position = await db.get(ExamPosition, ue.position_id)
    if not position or position.validation_status != "VALIDATED":
        return {"has_dna": False, "status": "POSITION_PENDING_VALIDATION", "syllabus_tree": []}
    notice = await db.get(ExamNotice, position.notice_id)
    if not notice or notice.exam_id != ue.exam_id:
        return {"has_dna": False, "status": "NOTICE_SCOPE_MISMATCH", "syllabus_tree": []}
    latest_notice = (
        await db.execute(
            select(ExamNotice).where(ExamNotice.exam_id == ue.exam_id)
            .order_by(ExamNotice.version_sequence.desc()).limit(1)
        )
    ).scalars().first()
    if not latest_notice or latest_notice.id != notice.id:
        return {"has_dna": False, "status": "DOCUMENT_VERSION_PENDING", "syllabus_tree": []}

    snapshot = await get_latest_ssot_snapshot(
        db, ue.exam_id, position_id=position.id, notice_id=notice.id, auto_compute=False,
    )
    if not snapshot or snapshot.get("position_id") != str(position.id):
        return {"has_dna": False, "status": "SYLLABUS_PENDING_VALIDATION", "syllabus_tree": []}

    official_facts = snapshot.get("official_facts") or {}
    syllabus = [
        {
            "discipline": discipline["name"],
            "topics": [
                {
                    "topic": topic["title"],
                    "evidence_document_id": topic.get("evidence_document_id"),
                    "evidence_page": topic.get("evidence_page"),
                    "evidence_excerpt": topic.get("evidence_excerpt"),
                }
                for topic in discipline.get("topics", [])
                if topic.get("validation_status") == "VALIDATED"
            ],
        }
        # `validated_disciplines` is the SSOT's evidence-gated collection. The
        # persisted public fact projection intentionally omits the internal
        # validation_status field, so applying another status check here would
        # silently hide every authorized discipline.
        for discipline in official_facts.get("validated_disciplines", [])
    ]

    validated_topic_count = sum(len(item["topics"]) for item in syllabus)
    # DNA analytics are not evidence. Preserve the response shape without
    # publishing raw model trees, inferred metadata, or unverified materials.
    return {
        "has_dna": bool(syllabus),
        "id": snapshot.get("snapshot_id"),
        "dna_version": snapshot.get("ssot_version"),
        "status": snapshot.get("state"),
        "confidence_score": None,
        "structured_notice": {
            "exam_id": str(ue.exam_id), "notice_id": str(notice.id),
            "notice_number": notice.notice_number, "document_version": snapshot.get("document_version"),
        },
        "position_profile": {"title": position.title},
        "syllabus_tree": syllabus,
        "board_xray": {},
        "evidence_summary": {
            "status": snapshot.get("state"),
            "validated_disciplines": len(syllabus),
            "validated_topics": validated_topic_count,
            "open_dependencies": len(snapshot.get("open_dependencies") or []),
        },
        "curated_materials": [],
        "coverage_map": [],
        "priority_matrix": [],
        "rectifications": [],
        "updated_at": snapshot.get("updated_at"),
    }


# ==============================================================================
# ROTAS ADMINISTRATIVAS — INTELIGÊNCIA, STORAGE E LIMPEZA SEGURA
# ==============================================================================

@router.get("/admin/intelligence")
async def get_admin_intelligence_dashboard(
    current_user: Annotated[User, Depends(require_admin_user("academic:read"))],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Painel administrativo de inteligência dos concursos, deduplicação, tarefas e armazenamento."""
    _require_admin(current_user)
    await ensure_journey_schema(db)

    docs_stats = (
        await db.execute(
            sa_text("""
                SELECT
                    COUNT(*) AS total_docs,
                    COUNT(*) FILTER (WHERE ingestion_status = 'completed') AS completed_docs,
                    COUNT(*) FILTER (WHERE ingestion_status = 'failed') AS failed_docs,
                    COALESCE(SUM(dedup_hits), 0) AS total_dedup_hits,
                    COUNT(*) FILTER (WHERE temp_file_path IS NOT NULL AND cleaned_up_at IS NULL) AS pending_temp_files
                FROM ingested_documents
            """)
        )
    ).mappings().first()

    dna_stats = (
        await db.execute(
            sa_text("""
                SELECT
                    COUNT(*) AS total_dnas,
                    COUNT(*) FILTER (WHERE status = 'ready') AS ready_dnas,
                    COALESCE(SUM(reuse_count), 0) AS total_dna_reuses,
                    COALESCE(SUM(tokens_used), 0) AS total_tokens_used
                FROM contest_dna
            """)
        )
    ).mappings().first()

    dnas = (
        await db.execute(
            sa_text("""
                SELECT id, exam_id, position_id, dna_version, status, confidence_score,
                       reuse_count, structured_notice_json, position_profile_json, updated_at
                FROM contest_dna
                ORDER BY updated_at DESC
                LIMIT 30
            """)
        )
    ).mappings().all()

    cleanups = (
        await db.execute(
            sa_text("""
                SELECT id, dry_run, eligible_count, files_deleted, bytes_reclaimed, errors_json, ran_at
                FROM document_cleanup_runs
                ORDER BY ran_at DESC
                LIMIT 10
            """)
        )
    ).mappings().all()

    tasks_pending = (
        await db.execute(
            sa_text("SELECT COUNT(*) FROM journey_async_tasks WHERE status IN ('pending', 'running')")
        )
    ).scalar_one()

    return {
        "metrics": {
            "total_docs": int(docs_stats["total_docs"] or 0),
            "completed_docs": int(docs_stats["completed_docs"] or 0),
            "failed_docs": int(docs_stats["failed_docs"] or 0),
            "total_dedup_hits": int(docs_stats["total_dedup_hits"] or 0),
            "pending_temp_files": int(docs_stats["pending_temp_files"] or 0),
            "total_dnas": int(dna_stats["total_dnas"] or 0),
            "ready_dnas": int(dna_stats["ready_dnas"] or 0),
            "total_dna_reuses": int(dna_stats["total_dna_reuses"] or 0),
            "total_tokens_used": int(dna_stats["total_tokens_used"] or 0),
            "tasks_pending": int(tasks_pending or 0),
        },
        "storage": get_storage_metrics(),
        "dnas": [
            {
                "id": str(d["id"]),
                "exam_id": str(d["exam_id"]),
                "position_id": str(d["position_id"]),
                "dna_version": d["dna_version"],
                "status": d["status"],
                "confidence_score": float(d["confidence_score"] or 0.0),
                "reuse_count": int(d["reuse_count"] or 0),
                "exam_title": (d["structured_notice_json"] or {}).get("exam_title") or "Concurso",
                "board_name": (d["structured_notice_json"] or {}).get("board_name") or "--",
                "position_title": (d["position_profile_json"] or {}).get("title") or "Cargo",
                "updated_at": d["updated_at"].isoformat() if d["updated_at"] else None,
            }
            for d in dnas
        ],
        "cleanup_runs": [
            {
                "id": str(c["id"]),
                "dry_run": bool(c["dry_run"]),
                "eligible_count": int(c["eligible_count"] or 0),
                "files_deleted": int(c["files_deleted"] or 0),
                "mb_reclaimed": round(int(c["bytes_reclaimed"] or 0) / (1024**2), 2),
                "errors": c["errors_json"] or [],
                "ran_at": c["ran_at"].isoformat() if c["ran_at"] else None,
            }
            for c in cleanups
        ],
    }


@router.post("/admin/cleanup")
async def trigger_admin_temp_cleanup(
    body: CleanupRunRequest,
    current_user: Annotated[User, Depends(require_admin_user("academic:write"))],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Executa simulação (dry_run=true) ou limpeza efetiva segura dos arquivos temporários."""
    _require_admin(current_user)
    await ensure_journey_schema(db)
    return await run_safe_temp_cleanup(
        db=db,
        dry_run=body.dry_run,
        completed_retention_hours=body.completed_retention_hours,
        failed_retention_hours=body.failed_retention_hours,
    )


@router.post("/admin/reprocess/{dna_id}")
async def trigger_admin_reprocess_dna(
    dna_id: uuid.UUID,
    body: ReprocessRequest,
    current_user: Annotated[User, Depends(require_admin_user("academic:write"))],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Permite reprocessamento seletivo de uma etapa do DNA do Concurso sem reenviar o edital."""
    _require_admin(current_user)
    await ensure_journey_schema(db)
    dna = (
        await db.execute(
            sa_text("SELECT id, exam_id, position_id, source_document_id FROM contest_dna WHERE id = :id"),
            {"id": str(dna_id)},
        )
    ).mappings().first()
    if not dna:
        raise HTTPException(status_code=404, detail="DNA do Concurso não encontrado.")

    asyncio.create_task(
        run_dna_enrichment_pipeline(
            dna_id=uuid.UUID(str(dna["id"])),
            user_id=current_user.id,
            exam_id=uuid.UUID(str(dna["exam_id"])),
            position_id=uuid.UUID(str(dna["position_id"])),
            source_document_id=uuid.UUID(str(dna["source_document_id"])) if dna["source_document_id"] else None,
            only_stage=body.stage,
        )
    )
    return {"queued": True, "dna_id": str(dna_id), "stage": body.stage or "all"}
