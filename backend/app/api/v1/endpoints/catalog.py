"""
Endpoints do Catálogo Centralizado de Concursos ("CONCURSOS DISPONÍVEIS"),
Upload Assíncrono com Detecção de Duplicidades, Fila Persistente de Processamento IA,
Notificações de Conclusão e Diagnóstico Administrativo do Catálogo.
"""
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import delete, func, or_, select, text, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.services import content_access as access
from app.services.admin_rbac import get_current_admin_context, require_admin_permission, require_admin_user
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.adaptive import Flashcard, FlashcardReview, StudyPlan, StudyPlanItem
from app.models.catalog import (
    Notification,
    ProcessingJob,
    ProcessingJobEvent,
    ProcessingJobStatusEnum,
    StudyPlanTemplate,
    UserExam,
)
from app.models.document import Document, DocumentChunk
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, ExamPosition, Topic
from app.models.question import Question, QuestionAttempt
from app.models.user import User, UserRoleEnum
from app.services.access_control import access_control_service
from app.services.entitlement_service import entitlement_service
from app.services.catalog_pipeline import catalog_pipeline_service

router = APIRouter()


class JoinExamRequest(BaseModel):
    position_id: Optional[uuid.UUID] = None


class MergeExamsRequest(BaseModel):
    source_exam_id: uuid.UUID
    target_exam_id: uuid.UUID


class ReviewDocumentOriginRequest(BaseModel):
    source_url: str


def _is_admin_user(user: User) -> bool:
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    return role_str == "admin" or user.role == UserRoleEnum.ADMIN


def _catalog_user(permission: str):
    """Validate administrative overrides on mixed owner/admin operations."""
    authorize = require_admin_permission(permission)

    async def check(request: Request, user: User = Depends(get_current_user),
                    db: AsyncSession = Depends(get_db)) -> User:
        if _is_admin_user(user):
            ctx = await authorize(await get_current_admin_context(request, db))
            if ctx.user.id != user.id:
                raise HTTPException(403, detail="Sessões divergentes.")
        return user

    return check


def _require_admin_user(user: User) -> None:
    if not _is_admin_user(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores autorizados.",
        )


def _is_exam_visible_to_user(exam: Exam, docs_for_exam: List[Document], current_user: User) -> bool:
    """
    Garante isolamento de documentos privados (Seção 13):
    Se um concurso foi criado exclusivamente a partir de documento privado (`is_shared_catalog == False`),
    somente o proprietário ou administrador pode visualizá-lo/acessá-lo.
    """
    if _is_admin_user(current_user):
        return True
    if not docs_for_exam:
        return True
    for d in docs_for_exam:
        meta = d.metadata_payload or {}
        if meta.get("is_shared_catalog", True) is True:
            return True
        if d.user_id == current_user.id:
            return True
    return False



def _compute_next_recommendation(disciplines: list) -> dict | None:
    """Calcula a disciplina mais urgente para estudar com base em peso x desempenho x tentativas."""
    if not disciplines:
        return None

    best = None
    best_score = -1.0

    for d in disciplines:
        weight = float(d.get("weight", 1.0))
        accuracy = float(d.get("accuracy_percent", 0.0))
        attempts = int(d.get("attempts_count", 0))

        # Urgency boost
        if attempts == 0:
            urgency = 2.0
        elif accuracy < 60.0:
            urgency = 1.5
        else:
            urgency = 1.0

        score = weight * (1.0 - accuracy / 100.0) * urgency

        if score > best_score:
            best_score = score
            best = d

    if best is None:
        return None

    attempts = int(best.get("attempts_count", 0))
    accuracy = float(best.get("accuracy_percent", 0.0))
    name = best.get("name", "")
    q_count = int(best.get("questions_count", 0))
    disc_id = best.get("id")

    if attempts == 0:
        action = "iniciar"
        message = f"Iniciar {name} — {q_count} questões disponíveis"
    elif accuracy < 60.0:
        action = "reforcar"
        message = f"Reforçar {name} — seu aproveitamento está em {accuracy:.0f}%"
    else:
        action = "manter"
        message = f"Manter o ritmo em {name} — aproveitamento de {accuracy:.0f}%"

    return {
        "discipline_name": name,
        "discipline_id": disc_id,
        "action": action,
        "message": message,
        "questions_count": q_count,
    }

@router.get("/exams", response_model=List[Dict[str, Any]])
async def list_catalog_exams(
    current_user: Annotated[User, Depends(_catalog_user("academic:read"))],
    db: AsyncSession = Depends(get_db),
    search: Optional[str] = Query(None, description="Pesquisar concurso pelo nome, órgão ou cargo"),
    board: Optional[str] = Query(None, description="Filtrar por banca organizadora"),
    organization: Optional[str] = Query(None, description="Filtrar por órgão ou instituição"),
    position: Optional[str] = Query(None, description="Filtrar por cargo"),
    year: Optional[int] = Query(None, description="Filtrar por ano"),
    state: Optional[str] = Query(None, description="Filtrar por UF/estado"),
    exam_id: Annotated[Optional[uuid.UUID], Query(description="Carregar um concurso específico por ID")] = None,
):
    """
    Lista todos os concursos disponíveis na seção 'CONCURSOS DISPONÍVEIS'
    com filtros combinados e contagens reais do banco de dados.
    Quando exam_id é informado explicitamente, retorna esse concurso mesmo se oculto da vitrine pública.
    """
    base_filter = (Exam.id == exam_id) if exam_id is not None else (Exam.is_active == True)
    stmt = (
        select(Exam)
        .where(base_filter)
        .options(
            selectinload(Exam.board),
            selectinload(Exam.notices).selectinload(ExamNotice.positions),
            selectinload(Exam.notices)
            .selectinload(ExamNotice.disciplines)
            .selectinload(Discipline.topics),
        )
        .order_by(Exam.year.desc(), Exam.updated_at.desc())
    )
    exams = list((await db.execute(stmt)).scalars().all())

    # Vínculos do usuário atual
    ue_stmt = select(UserExam).where(UserExam.user_id == current_user.id)
    user_exam_map = {ue.exam_id: ue for ue in (await db.execute(ue_stmt)).scalars().all()}

    # Contagem de questões por concurso
    q_counts_rows = (
        await db.execute(
            select(Question.exam_id, func.count(Question.id)).group_by(Question.exam_id)
        )
    ).all()
    q_counts = {row[0]: int(row[1]) for row in q_counts_rows if row[0]}

    # Templates de plano de estudos validados
    tpl_rows = (
        await db.execute(
            select(StudyPlanTemplate.exam_id, func.count(StudyPlanTemplate.id))
            .where(StudyPlanTemplate.is_validated == True)
            .group_by(StudyPlanTemplate.exam_id)
        )
    ).all()
    tpl_counts = {row[0]: int(row[1]) for row in tpl_rows if row[0]}

    # Planos individuais existentes
    sp_rows = (
        await db.execute(
            select(StudyPlan.exam_id, func.count(StudyPlan.id)).group_by(StudyPlan.exam_id)
        )
    ).all()
    sp_counts = {row[0]: int(row[1]) for row in sp_rows if row[0]}

    # Status de processamento mais recente por concurso
    jobs_rows = (
        await db.execute(
            select(ProcessingJob).order_by(ProcessingJob.created_at.desc())
        )
    ).scalars().all()
    latest_job_by_exam: Dict[uuid.UUID, ProcessingJob] = {}
    for jb in jobs_rows:
        if jb.exam_id and jb.exam_id not in latest_job_by_exam:
            latest_job_by_exam[jb.exam_id] = jb

    # Documentos por concurso (para checagem de privacidade)
    all_docs = list((await db.execute(select(Document))).scalars().all())
    docs_by_exam: Dict[uuid.UUID, List[Document]] = {}
    for d in all_docs:
        if d.exam_id:
            docs_by_exam.setdefault(d.exam_id, []).append(d)

    # Snapshots SSOT mais recentes por concurso, edital e cargo. Só esta
    # projeção autoriza conteúdo programático no catálogo contextualizado.
    ssot_by_scope: Dict[tuple, Dict[str, Any]] = {}
    try:
        from sqlalchemy import text as _sa_text
        _ssot_rows = (
            await db.execute(
                _sa_text(
                    """
                    SELECT DISTINCT ON (exam_id, notice_id, position_id)
                        exam_id, notice_id, position_id, state, has_validated_syllabus,
                        official_facts_json
                    FROM exam_ssot_snapshots
                    WHERE position_id IS NOT NULL
                    ORDER BY exam_id, notice_id, position_id, ssot_version DESC, created_at DESC
                    """
                )
            )
        ).mappings().all()
        for _sr in _ssot_rows:
            ssot_by_scope[(_sr["exam_id"], _sr["notice_id"], _sr["position_id"])] = {
                "state": _sr["state"],
                "has_validated_syllabus": bool(_sr["has_validated_syllabus"]),
                "official_facts": _sr["official_facts_json"] or {},
            }
    except Exception:
        ssot_by_scope = {}

    result: List[Dict[str, Any]] = []
    for ex in exams:
        ex_docs = docs_by_exam.get(ex.id, [])
        if not _is_exam_visible_to_user(ex, ex_docs, current_user):
            continue

        b_name = "Não informado"
        latest_notice = (
            sorted(ex.notices, key=lambda n: n.version_sequence, reverse=True)[0]
            if ex.notices
            else None
        )
        notice_number = latest_notice.notice_number if latest_notice else "Não informado"
        version_seq = latest_notice.version_sequence if latest_notice else 1

        positions_list: List[Dict[str, Any]] = []
        disciplines_list: List[Dict[str, Any]] = []

        from app.api.v1.endpoints.context import _is_selectable_position, _position_context_fields
        ordered_notices = sorted(ex.notices, key=lambda n: n.version_sequence, reverse=True) if ex.notices else []
        for p in (latest_notice.positions if latest_notice else []):
            if _is_selectable_position(p):
                positions_list.append(_position_context_fields(p))
        if not positions_list and len(ordered_notices) > 1:
            for fallback_notice in ordered_notices[1:]:
                fb_positions = [
                    _position_context_fields(p)
                    for p in (fallback_notice.positions or [])
                    if _is_selectable_position(p)
                ]
                if fb_positions:
                    latest_notice = fallback_notice
                    notice_number = fallback_notice.notice_number
                    version_seq = fallback_notice.version_sequence
                    positions_list = fb_positions
                    break

        edu_label = "Não informado"
        job_info = latest_job_by_exam.get(ex.id)
        proc_status = job_info.status if job_info else ProcessingJobStatusEnum.COMPLETED.value

        _user_pos_id = user_exam_map[ex.id].position_id if ex.id in user_exam_map else None
        _scoped_snap = (
            ssot_by_scope.get((ex.id, latest_notice.id, _user_pos_id))
            if latest_notice and _user_pos_id else None
        )
        _validated_syllabus = bool(_scoped_snap and _scoped_snap["has_validated_syllabus"])
        if _scoped_snap:
            b_name = (_scoped_snap.get("official_facts") or {}).get("board_name") or b_name
        if _validated_syllabus:
            disciplines_list = [
                {
                    "id": discipline["id"],
                    "name": discipline["name"],
                    "weight": discipline.get("weight", 1.0),
                    "topics_count": len(discipline.get("topics") or []),
                    "topics": [topic["title"] for topic in discipline.get("topics") or []][:15],
                }
                for discipline in (_scoped_snap.get("official_facts") or {}).get("validated_disciplines", [])
                if discipline.get("topics")
            ]
        _ssot_state = (
            _scoped_snap["state"]
            if _scoped_snap
            else ("AWAITING_COMPLEMENTATION" if _user_pos_id else "PENDING_POSITION_SELECTION")
        )
        has_plan = _validated_syllabus

        # Aplicação dos filtros de busca
        if search:
            q_norm = catalog_pipeline_service.normalize_text(search)
            pos_concat = " ".join(p["title"] for p in positions_list)
            haystack = catalog_pipeline_service.normalize_text(
                f"{ex.title} {ex.organization} {b_name} {notice_number} {pos_concat}"
            )
            if q_norm not in haystack:
                continue

        if board:
            if catalog_pipeline_service.normalize_text(board) not in catalog_pipeline_service.normalize_text(b_name or ""):
                continue

        if organization:
            if catalog_pipeline_service.normalize_text(organization) not in catalog_pipeline_service.normalize_text(ex.organization):
                continue

        if position:
            pos_norm = catalog_pipeline_service.normalize_text(position)
            pos_hay = catalog_pipeline_service.normalize_text(
                " ".join(p["title"] for p in positions_list) + " " + ex.title
            )
            if pos_norm not in pos_hay:
                continue

        if year is not None and ex.year != year:
            continue

        if state:
            if (ex.state or "").upper() != state.strip().upper():
                continue

        result.append(
            {
                "id": str(ex.id),
                "title": ex.title,
                "organization": ex.organization,
                "board_name": b_name,
                "notice_number": notice_number,
                "notice_id": str(latest_notice.id) if latest_notice else None,
                "notice_version": version_seq,
                "year": ex.year,
                "state": ex.state or "BR",
                "positions": positions_list,
                "primary_position": next(
                    (p["title"] for p in positions_list if p["id"] == str(_user_pos_id)),
                    "Selecione o cargo" if len(positions_list) > 1 else (
                        positions_list[0]["title"] if positions_list else "Não informado"
                    ),
                ),
                "education_level": edu_label,
                "processing_status": proc_status,
                "questions_count": q_counts.get(ex.id, 0),
                "disciplines_count": len(disciplines_list),
                "topics_count": sum(d["topics_count"] for d in disciplines_list),
                "has_study_plan": has_plan,
                "has_validated_syllabus": _validated_syllabus,
                "ssot_state": _ssot_state,
                "updated_at": ex.updated_at.isoformat() if ex.updated_at else datetime.now(timezone.utc).isoformat(),
                "is_in_user_exams": ex.id in user_exam_map,
                "user_position_id": (
                    str(user_exam_map[ex.id].position_id)
                    if (ex.id in user_exam_map and user_exam_map[ex.id].position_id)
                    else None
                ),
                "user_position_title": (
                    next(
                        (
                            p["title"]
                            for p in positions_list
                            if p["id"] and user_exam_map.get(ex.id) and str(user_exam_map[ex.id].position_id) == p["id"]
                        ),
                        None,
                    )
                    if ex.id in user_exam_map
                    else None
                ),
                "disciplines": disciplines_list,
            }
        )

    return result


@router.post("/exams/{exam_id}/join")
async def join_catalog_exam(
    exam_id: uuid.UUID,
    current_user: Annotated[User, Depends(_catalog_user("academic:read"))],
    db: AsyncSession = Depends(get_db),
    payload: Optional[JoinExamRequest] = None,
):
    """
    Adiciona um concurso existente do Catálogo Central aos estudos pessoais do aluno,
    reutilizando integralmente o edital, disciplinas, questões e gerando seu plano individual
    sem necessidade de novo upload ou reprocessamento de IA.
    """
    await access_control_service.enforce_active_access(db, current_user)

    exam = (await db.execute(select(Exam).where(Exam.id == exam_id))).scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Concurso não encontrado no catálogo.")

    exam_docs = list(
        (await db.execute(select(Document).where(Document.exam_id == exam_id))).scalars().all()
    )
    if not _is_exam_visible_to_user(exam, exam_docs, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado: este documento é privado e pertence a outro usuário.",
        )

    existing_ue = (
        await db.execute(
            select(UserExam).where(UserExam.user_id == current_user.id, UserExam.exam_id == exam_id)
        )
    ).scalar_one_or_none()
    if not existing_ue:
        await entitlement_service.enforce_quota(db, current_user, "max_active_exams")

    pos_id = payload.position_id if payload else None
    ue = await catalog_pipeline_service.link_exam_to_user(db, current_user.id, exam_id, position_id=pos_id)
    plan = await catalog_pipeline_service._ensure_user_study_plan_from_exam(db, current_user.id, exam_id)

    # Cria notificação persistente se ainda não existir para este concurso
    notif_exists = (
        await db.execute(
            select(Notification).where(
                Notification.user_id == current_user.id,
                Notification.exam_id == exam_id,
            )
        )
    ).scalars().first()
    if not notif_exists:
        db.add(
            Notification(
                user_id=current_user.id,
                exam_id=exam_id,
                title="Seu plano de estudos está pronto!",
                message=(
                    f"O concurso '{exam.title}' foi vinculado aos seus estudos pessoais e "
                    "seu cronograma individual já está disponível."
                ),
                action_label="ACESSAR MEU PLANO DE ESTUDOS",
                action_url="/cronograma",
            )
        )

    await db.commit()
    return {
        "status": "joined",
        "user_exam_id": str(ue.id),
        "exam_id": str(exam.id),
        "exam_title": exam.title,
        "study_plan_id": str(plan.id) if plan else None,
        "reused_from_catalog": True,
        "message": "Concurso adicionado aos seus estudos pessoais com sucesso!",
    }


@router.get("/my-exams", response_model=List[Dict[str, Any]])
async def list_my_exams(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Retorna os concursos vinculados aos estudos pessoais do aluno com progresso individual isolado."""
    ue_stmt = (
        select(UserExam)
        .where(UserExam.user_id == current_user.id)
        .options(
            selectinload(UserExam.exam).selectinload(Exam.board),
            selectinload(UserExam.position),
        )
        .order_by(UserExam.created_at.desc())
    )
    user_exams = list((await db.execute(ue_stmt)).scalars().all())

    # Tentativas de questões apenas deste usuário
    attempts = list(
        (
            await db.execute(
                select(QuestionAttempt, Question.exam_id)
                .join(Question, Question.id == QuestionAttempt.question_id)
                .where(QuestionAttempt.user_id == current_user.id)
            )
        ).all()
    )

    out: List[Dict[str, Any]] = []
    for ue in user_exams:
        if not ue.exam:
            continue
        ex_attempts = [a[0] for a in attempts if a[1] == ue.exam_id]
        correct = sum(1 for a in ex_attempts if a.is_correct)
        plan = (
            await db.execute(
                select(StudyPlan).where(
                    StudyPlan.user_id == current_user.id,
                    StudyPlan.exam_id == ue.exam_id,
                )
            )
        ).scalars().first()

        out.append(
            {
                "user_exam_id": str(ue.id),
                "exam_id": str(ue.exam.id),
                "title": ue.exam.title,
                "organization": ue.exam.organization,
                "board_name": ue.exam.board.name if ue.exam.board else "Banca Própria",
                "year": ue.exam.year,
                "position_title": ue.position.title if ue.position else "Selecione seu cargo",
                "study_plan_id": str(plan.id) if plan else None,
                "questions_answered_by_user": len(ex_attempts),
                "questions_correct_by_user": correct,
                "joined_at": ue.created_at.isoformat() if ue.created_at else None,
            }
        )
    return out






@router.get("/exams/{exam_id}/documents")
async def list_exam_documents(
    exam_id: uuid.UUID,
    current_user: Annotated[User, Depends(_catalog_user("academic:read"))],
    db: AsyncSession = Depends(get_db),
):
    """Lista documentos do edital, complementares (programas/retificações) e livros/materiais de estudo ingeridos."""
    await access_control_service.enforce_active_access(db, current_user)
    docs = list(
        (
            await db.execute(
                select(Document)
                .where(Document.exam_id == exam_id)
                .order_by(Document.created_at.desc())
            )
        ).scalars().all()
    )
    out = []
    for d in docs:
        meta = d.metadata_payload or {}
        category = meta.get("doc_category") or "EDITAL_PRINCIPAL"
        is_shared = bool(
            meta.get("is_shared_catalog") is True
            and category in {"EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"}
            and d.official_verification_status == "verified"
            and d.official_notice_id is not None
        )
        if not is_shared and d.user_id != current_user.id and not _is_admin_user(current_user):
            continue
        out.append(
            {
                "id": str(d.id),
                "title": d.title,
                "original_filename": d.original_filename,
                "doc_category": category,
                "doc_subtype": meta.get("doc_subtype") or ("EDITAL" if category == "EDITAL_PRINCIPAL" else "ANEXO"),
                "position_id": meta.get("position_id"),
                "position_title": meta.get("position_title"),
                "total_pages": d.total_pages or 0,
                "total_chunks": d.total_chunks or 0,
                "file_size_bytes": d.file_size_bytes or 0,
                "status": d.status.value if hasattr(d.status, "value") else str(d.status),
                "is_shared_catalog": is_shared,
                "official_verification_status": d.official_verification_status,
                "notice_id": str(d.official_notice_id) if d.official_notice_id else meta.get("notice_id"),
                "can_delete": (d.user_id == current_user.id or _is_admin_user(current_user)) and category != "EDITAL_PRINCIPAL",
                "extracted_disciplines_count": meta.get("extracted_disciplines_count", 0),
                "extracted_topics_count": meta.get("extracted_topics_count", 0),
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
        )
    return out


@router.post("/exams/{exam_id}/documents", status_code=status.HTTP_201_CREATED)
async def upload_exam_document(
    exam_id: uuid.UUID,
    file: Annotated[UploadFile, File(...)],
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    doc_category: Annotated[str, Form()] = "EDITAL_COMPLEMENTAR",
    doc_subtype: Annotated[str, Form()] = "PROGRAMA_PROVA",
    document_role: Annotated[Optional[str], Form()] = None,
    title: Annotated[Optional[str], Form()] = None,
    position_id: Annotated[Optional[uuid.UUID], Form()] = None,
    notice_id: Annotated[Optional[uuid.UUID], Form()] = None,
    extract_syllabus: Annotated[bool, Form()] = True,
    is_shared_catalog: Annotated[bool, Form()] = True,
):
    """
    Recebe um novo documento vinculado ao concurso:
    - doc_category='EDITAL_COMPLEMENTAR': programa da prova, retificação, anexo, bibliografia.
    - doc_category='MATERIAL_ESTUDO': livro em PDF, apostila, resumo, legislação para ingestão RAG.
    """
    await access_control_service.enforce_active_access(db, current_user)
    if document_role:
        role_map = {
            "syllabus": "PROGRAMA_PROVA",
            "exam_blueprint": "QUADRO_PROVAS",
            "rectification": "RETIFICACAO",
            "study_material": "MATERIAL_ESTUDO",
        }
        mapped = role_map.get(document_role.strip().lower())
        if mapped == "MATERIAL_ESTUDO":
            doc_category = "MATERIAL_ESTUDO"
        elif mapped:
            doc_subtype = mapped
    file_bytes = await file.read()
    try:
        return await catalog_pipeline_service.ingest_exam_document(
            db,
            user_id=current_user.id,
            exam_id=exam_id,
            filename=file.filename or "documento.pdf",
            file_bytes=file_bytes,
            content_type=file.content_type or "application/pdf",
            doc_category=doc_category,
            doc_subtype=doc_subtype,
            title=title,
            position_id=position_id,
            notice_id=notice_id,
            extract_syllabus=extract_syllabus,
            is_shared_catalog=is_shared_catalog,
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))


@router.post("/exams/{exam_id}/documents/{document_id}/verify-origin")
async def verify_exam_document_origin(
    exam_id: uuid.UUID,
    document_id: uuid.UUID,
    payload: ReviewDocumentOriginRequest,
    current_user: Annotated[User, Depends(require_admin_user("academic:write"))],
    db: AsyncSession = Depends(get_db),
):
    _require_admin_user(current_user)
    try:
        return await catalog_pipeline_service.review_document_origin(
            db, exam_id=exam_id, document_id=document_id,
            reviewer_id=current_user.id, source_url=payload.source_url,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.delete("/exams/{exam_id}/documents/{document_id}")
async def delete_exam_document(
    exam_id: uuid.UUID,
    document_id: uuid.UUID,
    current_user: Annotated[User, Depends(_catalog_user("academic:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Remove um documento complementar ou material de estudo enviado pelo próprio usuário (ou admin)."""
    await access_control_service.enforce_active_access(db, current_user)
    doc = (
        await db.execute(
            select(Document).where(Document.id == document_id, Document.exam_id == exam_id)
        )
    ).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Documento não encontrado.")
    if doc.user_id != current_user.id and not _is_admin_user(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sem permissão para remover este documento.")
    if doc.official_verification_status == "verified":
        raise HTTPException(status_code=409, detail="O documento é evidência oficial e deve ser preservado no histórico.")
    await db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == doc.id))
    await db.execute(delete(Document).where(Document.id == doc.id))
    await db.commit()
    return {"status": "deleted", "document_id": str(document_id)}


@router.post("/exams/{exam_id}/reanalyze")
async def reanalyze_catalog_exam(
    exam_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    notice_id: Optional[uuid.UUID] = None,
):
    """
    Reexecuta a leitura profunda por IA no PDF original do edital para extrair todos
    os cargos e disciplinas reais sem apagar o concurso nem as questões já criadas.
    """
    await access_control_service.enforce_active_access(db, current_user)
    try:
        result = await catalog_pipeline_service.reanalyze_exam_notice_with_ai(db, exam_id, notice_id=notice_id)
        return {
            "status": "reanalyzed",
            **result,
            "message": f"Conteúdo oficial reanalisado para {result['positions_total']} cargo(s).",
        }
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))


@router.delete("/my-exams/{exam_id}")
async def remove_exam_from_my_studies(
    exam_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Remove o vínculo individual do aluno (`user_exams`) e seu cronograma pessoal (`study_plans`),
    PRESERVANDO 100% do concurso no Catálogo Central e todas as questões da Base Permanente (Seção 5).
    """
    await db.execute(
        delete(UserExam).where(
            UserExam.user_id == current_user.id,
            UserExam.exam_id == exam_id,
        )
    )
    await db.execute(
        delete(StudyPlan).where(
            StudyPlan.user_id == current_user.id,
            StudyPlan.exam_id == exam_id,
        )
    )
    try:
        from sqlalchemy import text as _sa_text
        await db.execute(
            _sa_text("DELETE FROM user_onboarding_journeys WHERE user_id = :uid AND exam_id = :eid"),
            {"uid": current_user.id, "eid": exam_id},
        )
    except Exception:
        pass

    # Oculta o card de Concursos Disponíveis quando não restar aluno vinculado (ou ação admin),
    # preservando 100% do banco de dados, documentos, questões e embeddings.
    remaining_links = (
        await db.execute(select(func.count(UserExam.id)).where(UserExam.exam_id == exam_id))
    ).scalar() or 0
    if remaining_links == 0 or _is_admin_user(current_user):
        exam_obj = (await db.execute(select(Exam).where(Exam.id == exam_id))).scalar_one_or_none()
        if exam_obj:
            exam_obj.is_active = False

    await db.commit()

    remaining_questions = (
        await db.execute(select(func.count(Question.id)).where(Question.exam_id == exam_id))
    ).scalar() or 0

    return {
        "status": "unlinked",
        "exam_id": str(exam_id),
        "catalog_preserved": True,
        "permanent_questions_preserved_count": int(remaining_questions),
    }


@router.post("/upload-notice", status_code=status.HTTP_202_ACCEPTED)
async def upload_catalog_notice(
    file: Annotated[UploadFile, File(...)],
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    exam_id: Annotated[Optional[uuid.UUID], Form()] = None,
    position_title: Annotated[Optional[str], Form()] = None,
    is_rectification: Annotated[bool, Form()] = False,
    is_shared_catalog: Annotated[bool, Form()] = True,
):
    """
    Recebe um edital (PDF ou TXT), calcula SHA-256, verifica duplicidade/equivalência
    e inicia o processamento autônomo em segundo plano retornando imediatamente o card de status.
    """
    await access_control_service.enforce_active_access(db, current_user)
    if not exam_id:
        await entitlement_service.enforce_quota(db, current_user, "max_active_exams")

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O arquivo enviado está vazio.",
        )

    res = await catalog_pipeline_service.enqueue_notice_upload(
        db=db,
        user_id=current_user.id,
        filename=file.filename or "edital.pdf",
        file_bytes=file_bytes,
        content_type=file.content_type or "application/pdf",
        target_exam_id=exam_id,
        position_title_override=position_title,
        is_rectification=is_rectification,
        is_shared_catalog=is_shared_catalog,
    )
    return res


@router.get("/jobs", response_model=List[Dict[str, Any]])
async def list_processing_jobs(
    current_user: Annotated[User, Depends(_catalog_user("academic:read"))],
    db: AsyncSession = Depends(get_db),
    all_users: bool = Query(False),
):
    """Lista as tarefas de processamento em segundo plano com progresso e etapas reais."""
    stmt = (
        select(ProcessingJob)
        .options(selectinload(ProcessingJob.events))
        .order_by(ProcessingJob.created_at.desc())
        .limit(50)
    )
    if not (all_users and _is_admin_user(current_user)):
        stmt = stmt.where(ProcessingJob.user_id == current_user.id)

    jobs = list((await db.execute(stmt)).scalars().all())
    return [
        {
            "id": str(j.id),
            "user_id": str(j.user_id),
            "document_id": str(j.document_id) if j.document_id else None,
            "exam_id": str(j.exam_id) if j.exam_id else None,
            "sha256_hash": j.sha256_hash,
            "content_fingerprint": j.content_fingerprint,
            "status": j.status,
            "current_stage_message": j.current_stage_message,
            "completed_steps": j.completed_steps,
            "total_steps": j.total_steps,
            "progress_percent": j.progress_percent,
            "estimated_minutes": j.estimated_minutes,
            "estimated_message": j.estimated_message,
            "is_duplicate_reused": j.is_duplicate_reused,
            "dedup_resolution": j.dedup_resolution,
            "retry_count": j.retry_count,
            "error_message": j.error_message,
            "result_metadata": j.result_metadata,
            "created_at": j.created_at.isoformat() if j.created_at else None,
            "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            "events": [
                {
                    "id": str(ev.id),
                    "stage": ev.stage,
                    "message": ev.message,
                    "duration_ms": ev.duration_ms,
                    "details": ev.details_json,
                    "created_at": ev.created_at.isoformat() if ev.created_at else None,
                }
                for ev in sorted(j.events, key=lambda e: e.created_at or datetime.min.replace(tzinfo=timezone.utc))
            ],
        }
        for j in jobs
    ]


@router.get("/jobs/{job_id}", response_model=Dict[str, Any])
async def get_processing_job(
    job_id: uuid.UUID,
    current_user: Annotated[User, Depends(_catalog_user("academic:read"))],
    db: AsyncSession = Depends(get_db),
):
    """Retorna o estado detalhado e todos os eventos auditáveis de uma tarefa de processamento."""
    stmt = (
        select(ProcessingJob)
        .where(ProcessingJob.id == job_id)
        .options(selectinload(ProcessingJob.events))
    )
    j = (await db.execute(stmt)).scalar_one_or_none()
    if not j:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tarefa não encontrada.")
    if j.user_id != current_user.id and not _is_admin_user(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso negado.")

    return {
        "id": str(j.id),
        "user_id": str(j.user_id),
        "document_id": str(j.document_id) if j.document_id else None,
        "exam_id": str(j.exam_id) if j.exam_id else None,
        "sha256_hash": j.sha256_hash,
        "content_fingerprint": j.content_fingerprint,
        "status": j.status,
        "current_stage_message": j.current_stage_message,
        "completed_steps": j.completed_steps,
        "total_steps": j.total_steps,
        "progress_percent": j.progress_percent,
        "estimated_minutes": j.estimated_minutes,
        "estimated_message": j.estimated_message,
        "is_duplicate_reused": j.is_duplicate_reused,
        "dedup_resolution": j.dedup_resolution,
        "retry_count": j.retry_count,
        "error_message": j.error_message,
        "result_metadata": j.result_metadata,
        "created_at": j.created_at.isoformat() if j.created_at else None,
        "completed_at": j.completed_at.isoformat() if j.completed_at else None,
        "events": [
            {
                "id": str(ev.id),
                "stage": ev.stage,
                "message": ev.message,
                "duration_ms": ev.duration_ms,
                "details": ev.details_json,
                "created_at": ev.created_at.isoformat() if ev.created_at else None,
            }
            for ev in sorted(j.events, key=lambda e: e.created_at or datetime.min.replace(tzinfo=timezone.utc))
        ],
    }


@router.post("/jobs/{job_id}/cancel")
async def cancel_processing_job(
    job_id: uuid.UUID,
    current_user: Annotated[User, Depends(_catalog_user("academic:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Cancela uma tarefa de ingestão que ainda não atingiu estado terminal."""
    from app.models.catalog import ProcessingJobEvent

    j = (await db.execute(select(ProcessingJob).where(ProcessingJob.id == job_id))).scalar_one_or_none()
    if not j:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tarefa não encontrada.")
    if j.user_id != current_user.id and not _is_admin_user(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso negado.")

    terminal = {
        ProcessingJobStatusEnum.COMPLETED.value,
        ProcessingJobStatusEnum.FAILED.value,
        ProcessingJobStatusEnum.CANCELLED.value,
    }
    if j.status in terminal:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "JOB_ALREADY_TERMINAL",
                "status": j.status,
                "message": "Este processamento já foi encerrado e não pode ser cancelado.",
            },
        )

    j.status = ProcessingJobStatusEnum.CANCELLED.value
    j.current_stage_message = "Processamento cancelado pelo aluno."
    j.completed_at = datetime.now(timezone.utc)
    db.add(
        ProcessingJobEvent(
            job_id=j.id,
            stage=ProcessingJobStatusEnum.CANCELLED.value,
            message="Cancelamento solicitado pelo aluno.",
        )
    )
    await db.commit()
    return {
        "job_id": str(j.id),
        "status": j.status,
        "message": "Processamento cancelado com sucesso.",
    }


@router.post("/jobs/{job_id}/retry")
async def retry_processing_job(
    job_id: uuid.UUID,
    current_user: Annotated[User, Depends(_catalog_user("academic:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Permite reprocessar uma tarefa que tenha falhado."""
    j = (await db.execute(select(ProcessingJob).where(ProcessingJob.id == job_id))).scalar_one_or_none()
    if not j:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tarefa não encontrada.")
    if j.user_id != current_user.id and not _is_admin_user(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso negado.")

    j.status = ProcessingJobStatusEnum.RETRYING.value
    j.error_message = None
    await db.commit()

    updated = await catalog_pipeline_service.process_job_pipeline(db, j.id)
    return {
        "job_id": str(updated.id),
        "status": updated.status,
        "retry_count": updated.retry_count,
        "current_stage_message": updated.current_stage_message,
    }


@router.get("/notifications", response_model=List[Dict[str, Any]])
async def list_notifications(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Lista notificações persistentes do aluno (ex: 'Seu plano de estudos está pronto!')."""
    stmt = (
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(30)
    )
    notifs = list((await db.execute(stmt)).scalars().all())
    return [
        {
            "id": str(n.id),
            "exam_id": str(n.exam_id) if n.exam_id else None,
            "job_id": str(n.job_id) if n.job_id else None,
            "title": n.title,
            "message": n.message,
            "action_label": n.action_label,
            "action_url": n.action_url,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat() if n.created_at else None,
        }
        for n in notifs
    ]


@router.post("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Marca uma notificação persistente como lida."""
    n = (
        await db.execute(
            select(Notification).where(
                Notification.id == notification_id,
                Notification.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not n:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notificação não encontrada.")
    n.is_read = True
    await db.commit()
    return {"id": str(n.id), "is_read": True}


@router.get("/admin/diagnostics")
async def get_admin_catalog_diagnostics(
    current_admin: Annotated[User, Depends(require_admin_user("academic:read"))],
    db: AsyncSession = Depends(get_db),
):
    """
    Painel Administrativo do Catálogo, Tarefas de Processamento IA,
    Detecção de Duplicidades e Métricas da Base Permanente de Questões (Seção 15).
    """
    _require_admin_user(current_admin)
    total_exams = (await db.execute(select(func.count(Exam.id)))).scalar() or 0
    total_questions = (await db.execute(select(func.count(Question.id)))).scalar() or 0
    ai_questions = (
        await db.execute(select(func.count(Question.id)).where(Question.is_ai_generated == True))
    ).scalar() or 0
    official_questions = total_questions - ai_questions

    total_jobs = (await db.execute(select(func.count(ProcessingJob.id)))).scalar() or 0
    reused_jobs = (
        await db.execute(
            select(func.count(ProcessingJob.id)).where(ProcessingJob.is_duplicate_reused == True)
        )
    ).scalar() or 0
    failed_jobs = (
        await db.execute(
            select(func.count(ProcessingJob.id)).where(
                ProcessingJob.status == ProcessingJobStatusEnum.FAILED.value
            )
        )
    ).scalar() or 0
    total_user_exam_links = (await db.execute(select(func.count(UserExam.id)))).scalar() or 0

    recent_jobs = list(
        (
            await db.execute(
                select(ProcessingJob)
                .options(selectinload(ProcessingJob.events))
                .order_by(ProcessingJob.created_at.desc())
                .limit(25)
            )
        ).scalars().all()
    )

    recent_questions = list(
        (
            await db.execute(
                select(Question).where(access.reusable_question(None)).order_by(Question.created_at.desc()).limit(15)
            )
        ).scalars().all()
    )

    return {
        "metrics": {
            "total_catalog_exams": int(total_exams),
            "total_permanent_questions": int(total_questions),
            "ai_generated_questions": int(ai_questions),
            "official_exam_questions": int(official_questions),
            "total_processing_jobs": int(total_jobs),
            "duplicate_documents_reused": int(reused_jobs),
            "failed_jobs_count": int(failed_jobs),
            "total_student_exam_enrollments": int(total_user_exam_links),
        },
        "recent_jobs": [
            {
                "id": str(j.id),
                "status": j.status,
                "sha256_hash": j.sha256_hash[:16] + "...",
                "is_duplicate_reused": j.is_duplicate_reused,
                "dedup_resolution": j.dedup_resolution,
                "current_stage_message": j.current_stage_message,
                "progress_percent": j.progress_percent,
                "retry_count": j.retry_count,
                "error_message": j.error_message,
                "events_count": len(j.events),
                "created_at": j.created_at.isoformat() if j.created_at else None,
            }
            for j in recent_jobs
        ],
        "recent_questions": [
            {
                "id": str(q.id),
                "statement_preview": q.statement[:140] + ("..." if len(q.statement) > 140 else ""),
                "is_ai_generated": q.is_ai_generated,
                "official_exam_name": q.official_exam_name,
                "source_reference": q.source_reference,
                "difficulty_level": q.difficulty_level,
                "created_at": q.created_at.isoformat() if q.created_at else None,
            }
            for q in recent_questions
        ],
    }


@router.post("/admin/merge-exams")
async def admin_merge_duplicate_exams(
    payload: MergeExamsRequest,
    current_admin: Annotated[User, Depends(require_admin_user("academic:write"))],
    db: AsyncSession = Depends(get_db),
):
    """
    Fusão controlada de registros duplicados (Seção 15.8):
    Transfere editais, documentos, questões e vínculos de alunos do concurso de origem
    para o concurso canônico de destino sem perda de dados.
    """
    _require_admin_user(current_admin)
    if payload.source_exam_id == payload.target_exam_id:
        raise HTTPException(status_code=400, detail="Os IDs de origem e destino devem ser distintos.")

    src = (await db.execute(select(Exam).where(Exam.id == payload.source_exam_id))).scalar_one_or_none()
    tgt = (await db.execute(select(Exam).where(Exam.id == payload.target_exam_id))).scalar_one_or_none()
    if not src or not tgt:
        raise HTTPException(status_code=404, detail="Concurso de origem ou destino não encontrado.")

    await db.execute(
        update(Question).where(Question.exam_id == src.id).values(exam_id=tgt.id)
    )
    await db.execute(
        update(Document).where(Document.exam_id == src.id).values(exam_id=tgt.id)
    )
    await db.execute(
        update(ExamNotice).where(ExamNotice.exam_id == src.id).values(exam_id=tgt.id)
    )
    await db.execute(
        update(StudyPlan).where(StudyPlan.exam_id == src.id).values(exam_id=tgt.id)
    )
    src.is_active = False
    await db.commit()

    return {
        "status": "merged",
        "source_exam_id": str(src.id),
        "target_exam_id": str(tgt.id),
    }


@router.get("/dashboard-stats", response_model=Dict[str, Any])
async def get_real_dashboard_stats(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    exam_id: Optional[uuid.UUID] = Query(None, description="ID do concurso selecionado no painel"),
):
    """
    Calcula métricas 100% reais, auditáveis e em tempo real a partir do PostgreSQL
    para o concurso selecionado e para o aluno autenticado:
    - Meta Diária Focada (horas estudadas hoje vs. meta diária do plano + total acumulado)
    - Questões no Acervo (total real no banco para o concurso + tentativas e taxa de acerto real do aluno)
    - Cartões de Memorização (total real de flashcards do aluno + revisados + pendentes)
    - Disciplinas Mapeadas e desempenho real do aluno por disciplina
    """
    now_utc = datetime.now(timezone.utc)
    brt_offset = timezone(timedelta(hours=-3))
    now_brt = now_utc.astimezone(brt_offset)
    today_start_brt = now_brt.replace(hour=0, minute=0, second=0, microsecond=0)
    today_start_utc = today_start_brt.astimezone(timezone.utc)
    today_date = now_brt.date()

    # 1. Plano de estudos do usuário para o concurso selecionado
    sp_stmt = select(StudyPlan).where(
        StudyPlan.user_id == current_user.id,
        StudyPlan.is_active == True,
    )
    if exam_id:
        sp_exam_stmt = sp_stmt.where(StudyPlan.exam_id == exam_id)
        active_plan = (await db.execute(sp_exam_stmt.order_by(StudyPlan.created_at.desc()))).scalars().first()
    else:
        active_plan = None

    if not active_plan:
        active_plan = (await db.execute(sp_stmt.order_by(StudyPlan.created_at.desc()))).scalars().first()

    target_hours_per_day = float(active_plan.hours_per_day) if active_plan else 3.0

    # Minutos de itens de estudo concluídos hoje e no total pelo usuário
    plan_items_stmt = (
        select(StudyPlanItem)
        .join(StudyPlan, StudyPlan.id == StudyPlanItem.study_plan_id)
        .where(StudyPlan.user_id == current_user.id)
    )
    if exam_id:
        plan_items_stmt = plan_items_stmt.where(StudyPlan.exam_id == exam_id)

    all_plan_items = list((await db.execute(plan_items_stmt)).scalars().all())
    total_plan_items = len(all_plan_items)
    completed_plan_items_all = [it for it in all_plan_items if it.is_completed]
    completed_plan_items_today = [
        it
        for it in completed_plan_items_all
        if (it.completed_at and it.completed_at >= today_start_utc)
        or (not it.completed_at and it.target_date == today_date)
    ]

    plan_minutes_today = sum(int(it.allocated_minutes or 0) for it in completed_plan_items_today)
    plan_minutes_all_time = sum(int(it.allocated_minutes or 0) for it in completed_plan_items_all)

    # 2. Questões no Acervo Permanente e Tentativas Reais do Usuário
    if exam_id:
        exam_q_count = (
            await db.execute(select(func.count(Question.id)).where(Question.exam_id == exam_id))
        ).scalar() or 0
    else:
        exam_q_count = 0

    total_bank_q_count = (await db.execute(select(func.count(Question.id)))).scalar() or 0
    effective_questions_count = int(exam_q_count if exam_q_count > 0 else total_bank_q_count)

    att_stmt = (
        select(QuestionAttempt, Question.exam_id, Question.discipline_id)
        .join(Question, Question.id == QuestionAttempt.question_id)
        .where(QuestionAttempt.user_id == current_user.id)
    )
    user_attempts_rows = list((await db.execute(att_stmt)).all())
    if exam_id and exam_q_count > 0:
        filtered_attempts = [r for r in user_attempts_rows if r[1] == exam_id]
    else:
        filtered_attempts = user_attempts_rows

    total_attempts = len(filtered_attempts)
    correct_attempts = sum(1 for r in filtered_attempts if r[0].is_correct)
    accuracy_percent = round((correct_attempts / total_attempts) * 100.0, 1) if total_attempts > 0 else 0.0

    # Tempo gasto em questões hoje e no total
    q_seconds_today = sum(
        int(r[0].time_spent_seconds or 0)
        for r in filtered_attempts
        if r[0].created_at and r[0].created_at >= today_start_utc
    )
    q_seconds_all_time = sum(int(r[0].time_spent_seconds or 0) for r in filtered_attempts)

    # 3. Flashcards Reais do Usuário
    fc_stmt = select(Flashcard).where(Flashcard.user_id == current_user.id)
    if exam_id:
        fc_exam_cards = list((await db.execute(fc_stmt.where(Flashcard.exam_id == exam_id))).scalars().all())
    else:
        fc_exam_cards = []
    if not fc_exam_cards:
        fc_exam_cards = list((await db.execute(fc_stmt)).scalars().all())

    total_flashcards = len(fc_exam_cards)
    reviewed_flashcards = sum(1 for c in fc_exam_cards if (c.reps or 0) > 0)
    due_flashcards = sum(
        1
        for c in fc_exam_cards
        if (c.reps or 0) == 0 or (c.next_review_at and c.next_review_at <= now_utc)
    )

    fc_rev_stmt = (
        select(FlashcardReview)
        .join(Flashcard, Flashcard.id == FlashcardReview.flashcard_id)
        .where(Flashcard.user_id == current_user.id)
    )
    fc_reviews = list((await db.execute(fc_rev_stmt)).scalars().all())
    fc_ms_today = sum(
        int(rv.review_duration_ms or 0)
        for rv in fc_reviews
        if rv.created_at and rv.created_at >= today_start_utc
    )
    fc_ms_all_time = sum(int(rv.review_duration_ms or 0) for rv in fc_reviews)

    # Cálculo consolidado de Horas Estudadas Hoje e Total Acumulado
    studied_minutes_today = plan_minutes_today + (q_seconds_today / 60.0) + (fc_ms_today / 60000.0)
    studied_hours_today = round(studied_minutes_today / 60.0, 2)
    daily_goal_percent = min(
        100, int(round((studied_hours_today / max(0.1, target_hours_per_day)) * 100.0))
    )

    studied_minutes_all_time = (
        plan_minutes_all_time + (q_seconds_all_time / 60.0) + (fc_ms_all_time / 60000.0)
    )
    studied_hours_all_time = round(studied_minutes_all_time / 60.0, 2)

    # 4. Estatísticas Reais por Disciplina do Concurso Selecionado
    disciplines_breakdown: List[Dict[str, Any]] = []
    if exam_id:
        disc_stmt = (
            select(Discipline)
            .join(ExamNotice, ExamNotice.id == Discipline.notice_id)
            .where(ExamNotice.exam_id == exam_id)
            .options(selectinload(Discipline.topics))
            .order_by(Discipline.order_index.asc())
        )
        exam_disciplines = list((await db.execute(disc_stmt)).scalars().all())

        q_by_disc_rows = list(
            (
                await db.execute(
                    select(Question.discipline_id, func.count(Question.id))
                    .where(Question.exam_id == exam_id)
                    .group_by(Question.discipline_id)
                )
            ).all()
        )
        q_by_disc = {row[0]: int(row[1]) for row in q_by_disc_rows if row[0]}

        # Completed study plan items por disciplina (para status de tópico)
        completed_spis_stmt = (
            select(StudyPlanItem.discipline_id, StudyPlanItem.title, StudyPlanItem.is_completed)
            .join(StudyPlan, StudyPlan.id == StudyPlanItem.study_plan_id)
            .where(StudyPlan.user_id == current_user.id, StudyPlan.exam_id == exam_id)
        )
        completed_spis_rows = list((await db.execute(completed_spis_stmt)).all())
        # Map: discipline_id -> list of lowercase completed SPI titles
        completed_titles_by_disc: Dict[Any, List[str]] = {}
        for spi_row in completed_spis_rows:
            if spi_row[2]:  # is_completed
                disc_id = spi_row[0]
                if disc_id not in completed_titles_by_disc:
                    completed_titles_by_disc[disc_id] = []
                completed_titles_by_disc[disc_id].append(str(spi_row[1]).lower())

        max_weight = max((float(d.weight or 1.0) for d in exam_disciplines), default=1.0)

        for d in exam_disciplines:
            d_attempts = [r[0] for r in filtered_attempts if r[2] == d.id]
            d_att_count = len(d_attempts)
            d_corr_count = sum(1 for a in d_attempts if a.is_correct)
            d_acc = round((d_corr_count / d_att_count) * 100.0, 1) if d_att_count > 0 else 0.0
            d_weight = float(d.weight or 1.0)

            # Topics com status
            disc_completed_titles = completed_titles_by_disc.get(d.id, [])
            topics_data = []
            for t in sorted(d.topics or [], key=lambda x: x.order_index):
                # Heurística de status:
                # 1. Se há registro de mastery: "studied"
                # 2. Se há SPI concluído mencionando este tópico: "studied"
                # 3. Se disciplina tem tentativas: "in_progress"
                # 4. Caso contrário: "not_started"
                t_key = t.title[:30].lower()
                spi_studied = any(t_key in s for s in disc_completed_titles)
                if spi_studied:
                    t_status = "studied"
                elif d_att_count > 0:
                    t_status = "in_progress"
                else:
                    t_status = "not_started"

                topics_data.append({
                    "id": str(t.id),
                    "title": t.title,
                    "order_index": t.order_index,
                    "status": t_status,
                })

            disciplines_breakdown.append(
                {
                    "id": str(d.id),
                    "name": d.name,
                    "weight": d_weight,
                    "is_priority": d_weight == max_weight,
                    "topics_count": len(d.topics) if d.topics else 0,
                    "questions_count": q_by_disc.get(d.id, 0),
                    "attempts_count": d_att_count,
                    "correct_count": d_corr_count,
                    "accuracy_percent": d_acc,
                    "topics": topics_data,
                }
            )

    # 5. Data Real da Prova e Contador Regressivo (extraído de ExamNotice.parsed_metadata / StudyPlan.target_date)
    test_date_display: Optional[str] = None
    test_date_iso: Optional[str] = None
    registration_period: Optional[str] = None
    cronograma_source: Optional[str] = None
    salary_raw: Optional[str] = None
    position_title: Optional[str] = None
    vacancies_display: Optional[str] = None
    board_name_real: Optional[str] = None

    if exam_id:
        ex_obj = (
            await db.execute(
                select(Exam)
                .where(Exam.id == exam_id)
                .options(
                    selectinload(Exam.board),
                    selectinload(Exam.notices).selectinload(ExamNotice.positions),
                )
            )
        ).scalar_one_or_none()
        if ex_obj:
            board_name_real = ex_obj.board.name if ex_obj.board else None
            if ex_obj.notices:
                latest_n = sorted(ex_obj.notices, key=lambda n: n.version_sequence, reverse=True)[0]
                n_meta = latest_n.parsed_metadata or {}
                raw_td = n_meta.get("test_date")
                if raw_td and raw_td != "não informado":
                    test_date_display = str(raw_td)
                raw_iso = n_meta.get("test_date_iso")
                if raw_iso:
                    test_date_iso = str(raw_iso)
                elif test_date_display:
                    # Converte DD/MM/YYYY ou DD/MM/YY para ISO 8601 (09:00 BRT)
                    parts = test_date_display.split("/")
                    if len(parts) == 3:
                        d_p, m_p, y_p = parts[0].zfill(2), parts[1].zfill(2), parts[2]
                        if len(y_p) == 2:
                            y_p = f"20{y_p}"
                        test_date_iso = f"{y_p}-{m_p}-{d_p}T09:00:00-03:00"
                        test_date_display = f"{d_p}/{m_p}/{y_p}"

                reg_s = n_meta.get("registration_start")
                reg_e = n_meta.get("registration_end")
                if reg_s and reg_e and reg_s != "não informado":
                    registration_period = f"{reg_s} a {reg_e}"
                cronograma_source = n_meta.get("cronograma_source")
                salary_raw = n_meta.get("remuneracao")
                vacancies_display = n_meta.get("vagas")

                if latest_n.positions:
                    first_pos = latest_n.positions[0]
                    position_title = first_pos.title
                    if first_pos.salary_raw and first_pos.salary_raw != "não informado":
                        salary_raw = first_pos.salary_raw

    if not test_date_iso and active_plan and active_plan.target_date:
        td = active_plan.target_date
        test_date_iso = f"{td.isoformat()}T09:00:00-03:00"
        test_date_display = td.strftime("%d/%m/%Y")

    days_rem = 0
    hours_rem = 0
    minutes_rem = 0
    seconds_rem = 0
    total_seconds_rem = 0
    is_future_exam = False

    if test_date_iso:
        try:
            target_dt = datetime.fromisoformat(test_date_iso)
            if target_dt.tzinfo is None:
                target_dt = target_dt.replace(tzinfo=brt_offset)
            diff_sec = int((target_dt - now_utc).total_seconds())
            if diff_sec > 0:
                is_future_exam = True
                total_seconds_rem = diff_sec
                days_rem = diff_sec // 86400
                rem_after_days = diff_sec % 86400
                hours_rem = rem_after_days // 3600
                rem_after_hours = rem_after_days % 3600
                minutes_rem = rem_after_hours // 60
                seconds_rem = rem_after_hours % 60
        except Exception:
            pass

    return {
        "exam_id": str(exam_id) if exam_id else None,
        "exam_metadata": {
            "board_name": board_name_real,
            "position_title": position_title,
            "salary_raw": salary_raw,
            "vacancies_display": vacancies_display,
        },
        "exam_countdown": {
            "has_test_date": test_date_iso is not None,
            "test_date_display": test_date_display,
            "test_date_iso": test_date_iso,
            "registration_period": registration_period,
            "cronograma_source": cronograma_source,
            "is_future_exam": is_future_exam,
            "total_seconds_remaining": total_seconds_rem,
            "days_remaining": days_rem,
            "hours_remaining": hours_rem,
            "minutes_remaining": minutes_rem,
            "seconds_remaining": seconds_rem,
        },
        "daily_goal": {
            "studied_hours_today": studied_hours_today,
            "studied_minutes_today": round(studied_minutes_today, 1),
            "target_hours_per_day": target_hours_per_day,
            "percent_today": daily_goal_percent,
            "studied_hours_all_time": studied_hours_all_time,
            "completed_plan_items_count": len(completed_plan_items_all),
            "total_plan_items_count": total_plan_items,
        },
        "questions": {
            "total_in_bank": effective_questions_count,
            "exam_questions_count": int(exam_q_count),
            "total_platform_questions_count": int(total_bank_q_count),
            "user_attempts_count": total_attempts,
            "user_correct_count": correct_attempts,
            "user_accuracy_percent": accuracy_percent,
        },
        "flashcards": {
            "total_cards": total_flashcards,
            "reviewed_cards": reviewed_flashcards,
            "due_cards": due_flashcards,
            "total_reviews_logged": len(fc_reviews),
        },
        "disciplines": disciplines_breakdown,
        "next_recommendation": _compute_next_recommendation(disciplines_breakdown),
    }


class UpdateExamTestDateRequest(BaseModel):
    test_date: str  # Formato YYYY-MM-DD ou DD/MM/YYYY


@router.put("/exams/{exam_id}/test-date")
async def update_exam_test_date(
    exam_id: uuid.UUID,
    payload: UpdateExamTestDateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Atualiza a data real da prova no edital/plano do concurso selecionado para o contador regressivo."""
    raw = payload.test_date.strip()
    if "/" in raw:
        p = raw.split("/")
        y_str = f"20{p[2]}" if len(p[2]) == 2 else p[2]
        iso_date_str = f"{y_str}-{p[1].zfill(2)}-{p[0].zfill(2)}"
        disp_str = f"{p[0].zfill(2)}/{p[1].zfill(2)}/{y_str}"
    else:
        iso_date_str = raw[:10]
        p = iso_date_str.split("-")
        disp_str = f"{p[2]}/{p[1]}/{p[0]}"

    target_d = datetime.fromisoformat(f"{iso_date_str}T09:00:00-03:00").date()
    iso_full = f"{iso_date_str}T09:00:00-03:00"

    notices = list(
        (
            await db.execute(
                select(ExamNotice)
                .where(ExamNotice.exam_id == exam_id)
                .order_by(ExamNotice.version_sequence.desc())
            )
        ).scalars().all()
    )
    if notices:
        n = notices[0]
        meta = dict(n.parsed_metadata or {})
        meta["test_date"] = disp_str
        meta["test_date_iso"] = iso_full
        n.parsed_metadata = meta

    await db.execute(
        update(StudyPlan)
        .where(StudyPlan.exam_id == exam_id, StudyPlan.user_id == current_user.id)
        .values(target_date=target_d)
    )
    await db.commit()
    return {
        "exam_id": str(exam_id),
        "test_date_display": disp_str,
        "test_date_iso": iso_full,
    }


@router.get("/public-exams", response_model=List[Dict[str, Any]])
async def list_public_catalog_exams(
    db: AsyncSession = Depends(get_db),
    search: Optional[str] = Query(None, description="Busca pública por concurso, órgão, banca ou cargo"),
):
    """
    Endpoint público (Seção 7 da Homepage 'Seu concurso pode já estar aqui.'):
    Retorna exclusivamente os concursos públicos compartilhados do catálogo real,
    nunca expondo documentos privados enviados por alunos.
    """
    stmt = (
        select(Exam)
        .where(Exam.is_active == True)
        .options(
            selectinload(Exam.board),
            selectinload(Exam.notices).selectinload(ExamNotice.positions),
            selectinload(Exam.notices)
            .selectinload(ExamNotice.disciplines)
            .selectinload(Discipline.topics),
        )
        .order_by(Exam.year.desc(), Exam.updated_at.desc())
    )
    exams = list((await db.execute(stmt)).scalars().all())

    q_counts_rows = (
        await db.execute(
            select(Question.exam_id, func.count(Question.id)).group_by(Question.exam_id)
        )
    ).all()
    q_counts = {row[0]: int(row[1]) for row in q_counts_rows if row[0]}
    public_ssot_by_scope: Dict[tuple, Dict[str, Any]] = {}
    public_snapshot_rows = (await db.execute(text(
        """
        SELECT DISTINCT ON (exam_id, notice_id, position_id)
               exam_id, notice_id, position_id, has_validated_syllabus, official_facts_json
        FROM exam_ssot_snapshots
        WHERE position_id IS NOT NULL
        ORDER BY exam_id, notice_id, position_id, ssot_version DESC, created_at DESC
        """
    ))).mappings().all()
    for row in public_snapshot_rows:
        public_ssot_by_scope[(row["exam_id"], row["notice_id"], row["position_id"])] = {
            "has_validated_syllabus": bool(row["has_validated_syllabus"]),
            "official_facts": row["official_facts_json"] or {},
        }

    all_docs = list((await db.execute(select(Document))).scalars().all())
    docs_by_exam: Dict[uuid.UUID, List[Document]] = {}
    for d in all_docs:
        if d.exam_id:
            docs_by_exam.setdefault(d.exam_id, []).append(d)

    public_list: List[Dict[str, Any]] = []
    for ex in exams:
        ex_docs = docs_by_exam.get(ex.id, [])
        if ex_docs and not any((d.metadata_payload or {}).get("is_shared_catalog", True) for d in ex_docs):
            continue

        b_name = "Não informado"
        latest_n = (
            sorted(ex.notices, key=lambda n: n.version_sequence, reverse=True)[0]
            if ex.notices
            else None
        )
        notice_num = latest_n.notice_number if latest_n else "Não informado"
        test_date_disp = None

        validated_positions = [
            p for p in (latest_n.positions if latest_n else [])
            if p.validation_status == "VALIDATED"
        ]
        positions = []
        disciplines = []
        for p in validated_positions:
            positions.append(
                {
                    "title": p.title,
                    "education_level": "Não informado",
                    "salary_raw": None,
                    "vacancies_direct": None,
                }
            )

        # Public catalog has no selected student cargo. Only expose a syllabus
        # when the current notice has exactly one validated position and its
        # own scoped snapshot is sufficiently validated; never merge cargos.
        if latest_n and len(validated_positions) == 1:
            matching_position = validated_positions[0]
            snapshot = public_ssot_by_scope.get((ex.id, latest_n.id, matching_position.id))
            if snapshot:
                verified_facts = snapshot.get("official_facts") or {}
                b_name = verified_facts.get("board_name") or b_name
                test_date_disp = (verified_facts.get("test_date_evidence") or {}).get("value")
            if snapshot and snapshot["has_validated_syllabus"]:
                disciplines = [
                    {
                        "name": discipline["name"],
                        "weight": discipline.get("weight", 1.0),
                        "topics_count": len(discipline.get("topics") or []),
                    }
                    for discipline in (verified_facts.get("validated_disciplines") or [])
                    if discipline.get("topics")
                ]

        primary_pos = (
            positions[0]["title"] if len(positions) == 1
            else ("Selecione o cargo" if len(positions) > 1 else "Não informado")
        )
        salary_disp = (
            positions[0]["salary_raw"]
            if positions and positions[0].get("salary_raw") not in (None, "", "não informado")
            else None
        )

        if search:
            q_norm = catalog_pipeline_service.normalize_text(search)
            haystack = catalog_pipeline_service.normalize_text(
                f"{ex.title} {ex.organization} {b_name or ''} {notice_num or ''} {primary_pos or ''}"
            )
            if q_norm not in haystack:
                continue

        public_list.append(
            {
                "id": str(ex.id),
                "title": ex.title,
                "organization": ex.organization,
                "board_name": b_name,
                "notice_number": notice_num,
                "year": ex.year,
                "state": ex.state or "BR",
                "primary_position": primary_pos,
                "salary_raw": salary_disp,
                "test_date": test_date_disp,
                "questions_count": q_counts.get(ex.id, 0),
                "disciplines_count": len(disciplines),
                "topics_count": sum(d["topics_count"] for d in disciplines),
                "disciplines": disciplines,
                "has_study_plan": bool(disciplines),
            }
        )

    return public_list


