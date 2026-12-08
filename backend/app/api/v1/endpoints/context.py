"""
Módulo de Contexto de Preparação e Seleção de Cargo da Olivio AI.
Gerencia o edital e cargo ativos do estudante, compartilhados por todas as ferramentas da plataforma.
"""
from typing import Annotated, Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.catalog import ProcessingJob, StudyPlanTemplate, UserExam
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, ExamPosition, Topic
from app.models.user import User
from app.services.access_control import access_control_service
from app.services.catalog_pipeline import catalog_pipeline_service

router = APIRouter()


class SelectPositionRequest(BaseModel):
    exam_id: uuid.UUID
    position_id: Optional[uuid.UUID] = None


class CheckEditalRequest(BaseModel):
    identifier: str = Field(..., description="ID do exame, título do concurso ou hash do edital")
    file_hash: Optional[str] = None


class PositionDetailRead(BaseModel):
    id: str
    title: str
    education_level: str
    requirements: str
    salary_raw: str
    vacancies_direct: int
    vacancies_cr: bool
    stages: List[str] = []


class ActiveContextResponse(BaseModel):
    has_active_context: bool
    message: Optional[str] = None
    user_exam_id: Optional[str] = None
    exam: Optional[Dict[str, Any]] = None
    position: Optional[Dict[str, Any]] = None
    available_positions: List[Dict[str, Any]] = []
    disciplines: List[Dict[str, Any]] = []
    study_plan_id: Optional[str] = None
    joined_at: Optional[str] = None
    confirmation_banner: Optional[Dict[str, str]] = None


@router.get("/current", response_model=ActiveContextResponse)
async def get_current_study_context(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Any:
    """
    Retorna o contexto ativo de preparação do estudante (edital e cargo selecionados).
    Este contexto é a fonte única da verdade para todas as ferramentas da plataforma.
    """
    # 1. Busca o UserExam primário ativo do estudante
    ue_stmt = (
        select(UserExam)
        .where(UserExam.user_id == current_user.id)
        .where(UserExam.is_primary == True)
    )
    user_exam = (await db.execute(ue_stmt)).scalars().first()

    # Se não houver nenhum primário marcado, busca o mais recente e marca como primário
    if not user_exam:
        fallback_stmt = (
            select(UserExam)
            .where(UserExam.user_id == current_user.id)
            .order_by(UserExam.created_at.desc())
        )
        user_exam = (await db.execute(fallback_stmt)).scalars().first()
        if user_exam:
            user_exam.is_primary = True
            await db.commit()

    if not user_exam:
        return ActiveContextResponse(
            has_active_context=False,
            message="Nenhum edital ou cargo selecionado no momento. Selecione seu concurso no Catálogo para iniciar.",
            available_positions=[],
            disciplines=[],
        )

    # Carrega dados completos do Exam
    ex_stmt = (
        select(Exam)
        .where(Exam.id == user_exam.exam_id)
        .options(
            selectinload(Exam.board),
            selectinload(Exam.notices).selectinload(ExamNotice.positions),
            selectinload(Exam.notices).selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
        )
    )
    ex = (await db.execute(ex_stmt)).scalars().first()
    if not ex:
        return ActiveContextResponse(
            has_active_context=False,
            message="Edital vinculado não localizado no catálogo.",
            available_positions=[],
            disciplines=[],
        )

    board_name = ex.board.name if ex.board else "Não informada"
    latest_notice = ex.notices[-1] if ex.notices else None

    # Todos os cargos disponíveis no edital
    all_positions: List[Dict[str, Any]] = []
    for n in ex.notices:
        for p in n.positions:
            all_positions.append({
                "id": str(p.id),
                "title": p.title,
                "education_level": p.education_level,
                "requirements": p.requirements,
                "salary_raw": p.salary_raw,
                "vacancies_direct": p.vacancies_direct,
                "vacancies_cr": p.vacancies_cr,
                "stages": list(p.test_stages.keys()) if isinstance(p.test_stages, dict) else [],
            })

    # Cargo selecionado
    active_pos_dict: Optional[Dict[str, Any]] = None
    if user_exam.position_id:
        p_stmt = select(ExamPosition).where(ExamPosition.id == user_exam.position_id)
        p = (await db.execute(p_stmt)).scalars().first()
        if p:
            active_pos_dict = {
                "id": str(p.id),
                "title": p.title,
                "education_level": p.education_level,
                "requirements": p.requirements,
                "salary_raw": p.salary_raw,
                "vacancies_direct": p.vacancies_direct,
                "vacancies_cr": p.vacancies_cr,
                "stages": list(p.test_stages.keys()) if isinstance(p.test_stages, dict) else [],
            }
    
    if not active_pos_dict and all_positions:
        active_pos_dict = all_positions[0]

    # Disciplinas e tópicos estruturados — PRIORIZA o DNA individualizado do cargo escolhido (exam_id + position_id)
    disciplines_out: List[Dict[str, Any]] = []
    if active_pos_dict and active_pos_dict.get("id"):
        try:
            from sqlalchemy import text as sa_text
            dna_tree = (
                await db.execute(
                    sa_text("""
                        SELECT syllabus_tree_json
                        FROM contest_dna
                        WHERE exam_id = :eid AND position_id = :pid
                        LIMIT 1
                    """),
                    {"eid": str(ex.id), "pid": str(active_pos_dict["id"])},
                )
            ).scalar_one_or_none()
            if isinstance(dna_tree, list) and len(dna_tree) > 0:
                for idx_d, item in enumerate(dna_tree, start=1):
                    t_list = [
                        (t.get("topic") if isinstance(t, dict) else str(t))
                        for t in (item.get("topics") or [])
                    ]
                    disciplines_out.append({
                        "id": f"dna-{idx_d}",
                        "name": str(item.get("discipline") or "Disciplina"),
                        "weight": float(item.get("weight") or 1.0),
                        "topics_count": len(t_list),
                        "topics": t_list,
                    })
        except Exception:
            pass

    if not disciplines_out and latest_notice:
        for d in sorted(latest_notice.disciplines, key=lambda x: x.order_index):
            topics_list = [t.title for t in sorted(d.topics, key=lambda x: x.order_index)]
            disciplines_out.append({
                "id": str(d.id),
                "name": d.name,
                "weight": d.weight,
                "topics_count": len(topics_list),
                "topics": topics_list,
            })

    notice_meta = latest_notice.parsed_metadata if latest_notice else {}

    return ActiveContextResponse(
        has_active_context=True,
        user_exam_id=str(user_exam.id),
        exam={
            "id": str(ex.id),
            "title": ex.title,
            "organization": ex.organization,
            "year": ex.year,
            "state": ex.state or "BR",
            "board_name": board_name,
            "notice_number": latest_notice.notice_number if latest_notice else "Edital Oficial",
            "test_date": notice_meta.get("test_date") or None,
            "salary_raw": active_pos_dict.get("salary_raw") if active_pos_dict else None,
            "education_level": active_pos_dict.get("education_level") if active_pos_dict else None,
        },
        position=active_pos_dict,
        available_positions=all_positions,
        disciplines=disciplines_out,
        study_plan_id=None,
        joined_at=user_exam.created_at.isoformat() if user_exam.created_at else None,
    )


@router.post("/select", response_model=ActiveContextResponse)
async def select_study_context(
    body: SelectPositionRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Any:
    """
    Define ou altera o edital e cargo ativo do estudante.
    - Se o aluno já tiver o edital, atualiza o cargo e marca como primário.
    - Se for novo edital, vincula ao catálogo com o cargo escolhido.
    - Desativa is_primary dos outros concursos do estudante.
    - Retorna a confirmação visual e os dados completos de preparação.
    """
    await access_control_service.enforce_active_access(db, current_user)

    # 1. Verifica se o concurso existe
    ex_stmt = (
        select(Exam)
        .where(Exam.id == body.exam_id)
        .options(
            selectinload(Exam.board),
            selectinload(Exam.notices).selectinload(ExamNotice.positions),
            selectinload(Exam.notices).selectinload(ExamNotice.disciplines).selectinload(Discipline.topics),
        )
    )
    exam = (await db.execute(ex_stmt)).scalars().first()
    if not exam:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Edital não encontrado na base de conhecimento.",
        )

    # 2. Localiza o cargo selecionado
    chosen_position: Optional[ExamPosition] = None
    all_positions: List[ExamPosition] = []
    for n in exam.notices:
        all_positions.extend(n.positions)

    if body.position_id:
        for p in all_positions:
            if p.id == body.position_id:
                chosen_position = p
                break
        if not chosen_position:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="O cargo selecionado não pertence a este edital.",
            )
    elif all_positions:
        chosen_position = all_positions[0]

    # 3. Desativa outros concursos primários do aluno
    await db.execute(
        update(UserExam)
        .where(UserExam.user_id == current_user.id)
        .values(is_primary=False)
    )

    # 4. Verifica se o aluno já tem este UserExam
    ue_stmt = select(UserExam).where(
        UserExam.user_id == current_user.id,
        UserExam.exam_id == body.exam_id,
    )
    ue = (await db.execute(ue_stmt)).scalars().first()

    if ue:
        ue.position_id = chosen_position.id if chosen_position else None
        ue.is_primary = True
    else:
        ue = UserExam(
            user_id=current_user.id,
            exam_id=body.exam_id,
            position_id=chosen_position.id if chosen_position else None,
            is_primary=True,
            custom_hours_per_day=3.0,
        )
        db.add(ue)

    await db.flush()

    # 5. Garante plano de estudos individual gerado para o concurso
    user_plan = await catalog_pipeline_service._ensure_user_study_plan_from_exam(
        db, current_user.id, body.exam_id
    )
    await db.commit()

    # 6. Monta resposta de confirmação completa
    board_name = exam.board.name if exam.board else "Não informada"
    latest_notice = exam.notices[-1] if exam.notices else None

    positions_list = [
        {
            "id": str(p.id),
            "title": p.title,
            "education_level": p.education_level,
            "requirements": p.requirements,
            "salary_raw": p.salary_raw,
            "vacancies_direct": p.vacancies_direct,
            "vacancies_cr": p.vacancies_cr,
        }
        for p in all_positions
    ]

    disciplines_out = []
    if latest_notice:
        for d in sorted(latest_notice.disciplines, key=lambda x: x.order_index):
            topics_list = [t.title for t in sorted(d.topics, key=lambda x: x.order_index)]
            disciplines_out.append({
                "id": str(d.id),
                "name": d.name,
                "weight": d.weight,
                "topics_count": len(topics_list),
                "topics": topics_list,
            })

    pos_title = chosen_position.title if chosen_position else "Cargo Geral do Edital"

    return ActiveContextResponse(
        has_active_context=True,
        user_exam_id=str(ue.id),
        message="Sua preparação está configurada!",
        confirmation_banner={
            "title": "Sua preparação está configurada!",
            "edital": exam.title,
            "cargo": pos_title,
            "subtext": "Todas as ferramentas do Olivio AI agora estão personalizadas para sua preparação.",
        },
        exam={
            "id": str(exam.id),
            "title": exam.title,
            "organization": exam.organization,
            "year": exam.year,
            "state": exam.state or "BR",
            "board_name": board_name,
            "notice_number": latest_notice.notice_number if latest_notice else "001",
        },
        position={
            "id": str(chosen_position.id) if chosen_position else None,
            "title": pos_title,
            "education_level": chosen_position.education_level if chosen_position else "Superior",
            "requirements": chosen_position.requirements if chosen_position else "Conforme edital",
            "salary_raw": chosen_position.salary_raw if chosen_position else "Conforme edital",
            "vacancies_direct": chosen_position.vacancies_direct if chosen_position else 1,
            "vacancies_cr": chosen_position.vacancies_cr if chosen_position else True,
        } if chosen_position else None,
        available_positions=positions_list,
        disciplines=disciplines_out,
        study_plan_id=str(user_plan.id) if user_plan else None,
    )


@router.get("/exam/{exam_id}/positions")
async def get_exam_positions(
    exam_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> Any:
    """
    Retorna dinamicamente todos os cargos extraídos do edital especificado para exibição no dropdown.
    """
    ex_stmt = (
        select(Exam)
        .where(Exam.id == exam_id)
        .options(
            selectinload(Exam.board),
            selectinload(Exam.notices).selectinload(ExamNotice.positions),
        )
    )
    exam = (await db.execute(ex_stmt)).scalars().first()
    if not exam:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Edital não encontrado no catálogo.",
        )

    positions: List[Dict[str, Any]] = []
    for n in exam.notices:
        for p in n.positions:
            positions.append({
                "id": str(p.id),
                "title": p.title,
                "education_level": p.education_level,
                "requirements": p.requirements,
                "salary_raw": p.salary_raw,
                "vacancies_direct": p.vacancies_direct,
                "vacancies_cr": p.vacancies_cr,
                "stages": list(p.test_stages.keys()) if isinstance(p.test_stages, dict) else [],
            })

    return {
        "exam_id": str(exam.id),
        "exam_title": exam.title,
        "organization": exam.organization,
        "board_name": exam.board.name if exam.board else "Não informada",
        "positions": positions,
        "total_positions": len(positions),
    }


@router.post("/check-edital")
async def check_edital_ingested(
    body: CheckEditalRequest,
    db: AsyncSession = Depends(get_db),
) -> Any:
    """
    Verifica se um edital já foi ingerido e processado na base do Olivio AI.
    Retorna a mensagem oficial de localização e a lista de cargos extraídos para o dropdown.
    """
    clean_id = body.identifier.strip()
    found_exam: Optional[Exam] = None

    # 1. Tenta por UUID direto
    try:
        exam_uuid = uuid.UUID(clean_id)
        ex_stmt = (
            select(Exam)
            .where(Exam.id == exam_uuid)
            .options(
                selectinload(Exam.board),
                selectinload(Exam.notices).selectinload(ExamNotice.positions),
            )
        )
        found_exam = (await db.execute(ex_stmt)).scalars().first()
    except ValueError:
        pass

    # 2. Tenta por Hash SHA256 no ProcessingJob ou Documento
    if not found_exam and (body.file_hash or len(clean_id) == 64):
        target_hash = (body.file_hash or clean_id).lower()
        job_stmt = select(ProcessingJob).where(ProcessingJob.sha256_hash == target_hash)
        job = (await db.execute(job_stmt)).scalars().first()
        if job and job.exam_id:
            ex_stmt = (
                select(Exam)
                .where(Exam.id == job.exam_id)
                .options(
                    selectinload(Exam.board),
                    selectinload(Exam.notices).selectinload(ExamNotice.positions),
                )
            )
            found_exam = (await db.execute(ex_stmt)).scalars().first()

    # 3. Tenta por similaridade textual no título ou organização
    if not found_exam and len(clean_id) >= 3:
        s_term = f"%{clean_id}%"
        ex_stmt = (
            select(Exam)
            .where(Exam.is_active == True)
            .where(or_(Exam.title.ilike(s_term), Exam.organization.ilike(s_term)))
            .options(
                selectinload(Exam.board),
                selectinload(Exam.notices).selectinload(ExamNotice.positions),
            )
            .limit(1)
        )
        found_exam = (await db.execute(ex_stmt)).scalars().first()

    if not found_exam:
        return {
            "found": False,
            "message": "Edital não localizado na base de conhecimento. Você pode enviar o arquivo para processamento automático.",
            "exam": None,
            "positions": [],
        }

    # Edital localizado! Extrai os cargos reais
    positions: List[Dict[str, Any]] = []
    for n in found_exam.notices:
        for p in n.positions:
            positions.append({
                "id": str(p.id),
                "title": p.title,
                "education_level": p.education_level,
                "requirements": p.requirements,
                "salary_raw": p.salary_raw,
                "vacancies_direct": p.vacancies_direct,
                "vacancies_cr": p.vacancies_cr,
            })

    return {
        "found": True,
        "message": "Edital localizado! O Olivio AI já possui este edital em sua base de conhecimento. Agora selecione o cargo para personalizarmos sua preparação.",
        "exam": {
            "id": str(found_exam.id),
            "title": found_exam.title,
            "organization": found_exam.organization,
            "year": found_exam.year,
            "board_name": found_exam.board.name if found_exam.board else "Não informada",
        },
        "positions": positions,
        "total_positions": len(positions),
    }


@router.get("/my-contexts")
async def list_my_study_contexts(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Any:
    """
    Retorna todos os concursos/cargos aos quais o estudante está vinculado,
    permitindo alternar de foco sem perder o progresso de cada um.
    """
    ue_stmt = (
        select(UserExam)
        .where(UserExam.user_id == current_user.id)
        .order_by(UserExam.is_primary.desc(), UserExam.updated_at.desc())
    )
    user_exams = list((await db.execute(ue_stmt)).scalars().all())

    out = []
    for ue in user_exams:
        ex = (await db.execute(
            select(Exam).where(Exam.id == ue.exam_id).options(selectinload(Exam.board))
        )).scalars().first()
        if not ex:
            continue
        
        pos_title = "Cargo Geral"
        if ue.position_id:
            pos_obj = (await db.execute(
                select(ExamPosition).where(ExamPosition.id == ue.position_id)
            )).scalars().first()
            if pos_obj:
                pos_title = pos_obj.title

        out.append({
            "user_exam_id": str(ue.id),
            "exam_id": str(ue.exam_id),
            "exam_title": ex.title,
            "organization": ex.organization,
            "board_name": ex.board.name if ex.board else "Não informada",
            "position_id": str(ue.position_id) if ue.position_id else None,
            "position_title": pos_title,
            "is_primary": ue.is_primary,
            "joined_at": ue.created_at.isoformat() if ue.created_at else None,
        })
    return out
