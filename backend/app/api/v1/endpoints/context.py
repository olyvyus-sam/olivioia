"""
Módulo de Contexto de Preparação e Seleção de Cargo da Moy IA.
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
from app.services.ssot_engine import get_latest_ssot_snapshot

router = APIRouter()


async def resolve_user_exam_context(
    db: AsyncSession,
    user_id: uuid.UUID,
    exam_id: Optional[uuid.UUID] = None,
) -> Optional[UserExam]:
    """
    Resolução canônica do vínculo de concurso do estudante:
    - Com exam_id explícito: retorna apenas o vínculo daquele concurso (sem alterar is_primary).
    - Sem exam_id: retorna estritamente o vínculo marcado com is_primary=True.
      Um concurso apenas salvo (is_primary=False) nunca é promovido automaticamente.
    """
    if exam_id is not None:
        stmt = (
            select(UserExam)
            .where(UserExam.user_id == user_id, UserExam.exam_id == exam_id)
            .limit(1)
        )
        return (await db.execute(stmt)).scalars().first()

    stmt = (
        select(UserExam)
        .where(UserExam.user_id == user_id, UserExam.is_primary == True)  # noqa: E712
        .order_by(UserExam.updated_at.desc().nullslast(), UserExam.created_at.desc())
        .limit(1)
    )
    return (await db.execute(stmt)).scalars().first()


def resolve_valid_position_for_notice(
    position: Optional[ExamPosition],
    latest_notice: Optional[ExamNotice],
) -> Optional[ExamPosition]:
    """
    Retorna o cargo somente se existir, pertencer à versão vigente do edital
    (latest_notice) e continuar elegível para seleção segundo _is_selectable_position.
    """
    if position is None or latest_notice is None:
        return None
    if position.notice_id != latest_notice.id:
        return None
    if not _is_selectable_position(position):
        return None
    return position


def _is_selectable_position(position: ExamPosition) -> bool:
    """
    A position is selectable when it is either fully VALIDATED or EXTRACTED from an
    official portal with confirmed edital binding provenance.
    Syllabus-gated AI generation remains strictly fail-closed until the syllabus is VALIDATED.
    """
    if position.validation_status == "VALIDATED":
        return True
    if position.validation_status == "EXTRACTED":
        prov = (position.test_stages or {}).get("official_portal_provenance") or {}
        return prov.get("edital_binding_confirmed") is True
    return False


def _position_context_fields(position: Optional[ExamPosition]) -> Dict[str, Any]:
    if position is None:
        return {}
    prov = (position.test_stages or {}).get("official_portal_provenance") or {}
    area = position.area or None
    display_title = f"{position.title} — {area}" if area else position.title
    vacancy_status = prov.get("vacancy_status") or (
        "OPEN" if (position.vacancies_direct or 0) > 0 else ("CR" if position.vacancies_cr else "ZERO_VACANCIES")
    )
    return {
        "id": str(position.id),
        "title": display_title,
        "role_title": position.title,
        "area": area,
        "locality": position.locality,
        "workload": prov.get("workload"),
        "vacancy_class": prov.get("vacancy_class"),
        "vacancy_status": vacancy_status,
        "education_level": position.education_level or "não informado",
        "requirements": position.requirements or "não informado",
        "salary_raw": position.salary_raw or "não informado",
        "vacancies_direct": int(position.vacancies_direct or 0),
        "vacancies_cr": bool(position.vacancies_cr),
        "source_url": prov.get("source_url"),
        "evidence_excerpt": prov.get("evidence_excerpt"),
        "has_syllabus_link": bool(prov.get("has_syllabus_link")),
        "syllabus_url": prov.get("syllabus_url"),
        "syllabus_pending": position.validation_status != "VALIDATED",
        "validation_status": position.validation_status,
        "stages": [],
    }


def _validated_context_disciplines(snapshot: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not snapshot or not snapshot.get("position_id"):
        return []
    facts = snapshot.get("official_facts") or {}
    # SSOT constructs this collection only after its evidence gate succeeds.
    return [
        {
            "id": discipline["id"], "name": discipline["name"],
            "weight": discipline.get("weight", 1.0),
            "topics_count": len(discipline.get("topics") or []),
            "topics": [topic["title"] for topic in discipline.get("topics") or []],
        }
        for discipline in facts.get("validated_disciplines", [])
        if discipline.get("topics")
    ]


def _student_document_status(snapshot: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """Expose a minimal Portuguese completeness summary without technical identifiers."""
    if not snapshot:
        return {
            "status": "pending",
            "message": "Seu cargo foi identificado; o conteúdo oficial ainda aguarda validação documental.",
            "pending_fields": [],
            "tools": [],
        }
    facts = snapshot.get("official_facts") or {}
    matrix = snapshot.get("readiness_matrix") or {}
    summary = matrix.get("summary") or {}
    status = str(facts.get("syllabus_status") or summary.get("syllabus_status") or "absent").lower()
    critical_dependencies = [
        dependency for dependency in snapshot.get("open_dependencies", [])
        if str(dependency.get("criticality", "")).upper() == "CRITICAL"
    ]
    if status == "complete" and not critical_dependencies:
        message = "Conteúdo programático validado no escopo dos documentos disponíveis."
    elif status in {"partial", "partially_validated"}:
        message = "Encontramos parte do conteúdo programático. As ferramentas oficiais usam somente os tópicos comprovados."
    elif critical_dependencies:
        message = "Ainda precisamos localizar o programa de prova específico para seu cargo. Envie o documento complementar em Documentos do concurso."
    else:
        message = "Seu cargo foi identificado; o conteúdo oficial ainda aguarda validação documental."

    labels = {
        "cargo": "Cargo", "conteudo_programatico": "Conteúdo programático",
        "modalidade_avaliacao": "Modalidade da avaliação", "data_prova": "Data da prova",
        "banca_examinadora": "Banca examinadora", "escolaridade_exigida": "Escolaridade exigida",
        "requisitos_do_cargo": "Requisitos do cargo", "numero_de_vagas": "Número de vagas",
        "remuneracao": "Remuneração", "quantidade_questoes": "Quantidade de questões",
        "pesos_das_disciplinas": "Pesos das disciplinas",
        "criterios_de_aprovacao_e_eliminacao": "Critérios de aprovação e eliminação",
    }
    state_labels = {
        "VALIDATED": "Confirmado", "COMPLETE": "Confirmado", "IDENTIFIED": "Identificado",
        "PARTIAL": "Parcial",
        "PENDING": "Pendente de confirmação", "NOT_IDENTIFIED": "Pendente de confirmação",
        "AWAITING_PUBLICATION": "Aguardando publicação", "NOT_APPLICABLE": "Não se aplica",
        "CONFLICTING": "Informações divergentes", "INCONCLUSIVE": "Não foi possível confirmar",
    }
    field_reasons = {
        "escolaridade_exigida": "Ajuda a confirmar os requisitos de ingresso do cargo.",
        "requisitos_do_cargo": "Evita orientar sobre requisitos que não constem no edital.",
        "numero_de_vagas": "É uma informação oficial do certame; a ausência não bloqueia o estudo do conteúdo.",
        "remuneracao": "É uma informação oficial do cargo; a ausência não bloqueia o estudo do conteúdo.",
        "quantidade_questoes": "É necessária para montar simulados com a composição publicada.",
        "pesos_das_disciplinas": "Só influencia a priorização quando os pesos estiverem expressamente publicados.",
        "criterios_de_aprovacao_e_eliminacao": "Evita apresentar como oficial um critério que ainda não foi comprovado.",
        "conteudo_programatico": "As ferramentas pedagógicas oficiais dependem dos tópicos validados para o cargo.",
        "modalidade_avaliacao": "É necessária para disponibilizar simulados e preparação coerentes com a seleção.",
        "data_prova": "Só o planejamento orientado à data depende desta informação.",
        "banca_examinadora": "Só os formatos específicos da banca dependem desta informação.",
    }
    fields = (summary.get("essential_information") or {}).get("fields", [])
    modality_reqs = summary.get("modality_requirements") or {}
    modality_labels = {
        "prova_objetiva": "Prova objetiva / múltipla escolha",
        "prova_discursiva": "Prova discursiva",
        "prova_didatica": "Prova didática",
        "avaliacao_de_titulos": "Avaliação de títulos",
    }
    identified_modalities = [
        modality_labels[mkey]
        for mkey in ("prova_objetiva", "prova_discursiva", "prova_didatica", "avaliacao_de_titulos")
        if isinstance(modality_reqs.get(mkey), dict)
        and str(modality_reqs[mkey].get("status", "")).upper() == "IDENTIFIED"
    ]

    pending_fields = [
        {
            "field": item.get("field"),
            "label": labels.get(item.get("field"), "Informação do edital"),
            "status": state_labels.get(str(item.get("status", "PENDING")).upper(), "Pendente de confirmação"),
            "raw_status": str(item.get("status", "PENDING")).upper(),
            "effects": item.get("affects_tools", []),
            "why": field_reasons.get(item.get("field"), "Essa informação só pode ser usada depois de confirmada no documento oficial."),
            "action": "Envie o edital ou documento complementar correspondente para análise.",
        }
        for item in fields
        if str(item.get("status", "PENDING")).upper() not in {"VALIDATED", "COMPLETE", "IDENTIFIED", "NOT_APPLICABLE"}
    ]

    identified_fields = []
    for item in fields:
        raw_st = str(item.get("status", "")).upper()
        if raw_st == "IDENTIFIED":
            entry: Dict[str, Any] = {
                "field": item.get("field"),
                "label": labels.get(item.get("field"), "Informação do edital"),
                "status": state_labels["IDENTIFIED"],
                "raw_status": "IDENTIFIED",
                "effects": item.get("affects_tools", []),
            }
            if item.get("field") == "modalidade_avaliacao" and identified_modalities:
                entry["details"] = identified_modalities
                pending_detail_names = [
                    pf["label"] for pf in pending_fields
                    if pf.get("field") in {"quantidade_questoes", "pesos_das_disciplinas", "banca_examinadora"}
                ]
                if pending_detail_names:
                    entry["pending_details"] = pending_detail_names
            identified_fields.append(entry)

    tool_labels = {
        "cronograma": "Cronograma", "questoes_contextuais": "Questões do edital",
        "simulados_edital": "Simulados do edital", "edital_verticalizado": "Edital verticalizado",
        "resumos_edital": "Resumos do edital", "flashcards_edital": "Flashcards do edital",
        "mapas_mentais": "Mapas mentais do edital", "painel_geral": "Visão geral",
    }
    tools = []
    for key, value in matrix.items():
        if key in tool_labels and isinstance(value, dict) and "allowed" in value:
            allowed = bool(value.get("allowed"))
            mode = value.get("mode")
            availability_state = value.get("availability_state")
            if not availability_state:
                if not allowed:
                    availability_state = "not_applicable" if mode == "not_applicable" else "awaiting_evidence"
                elif mode in {
                    "official_without_date", "training_only", "official_topics_generic_format",
                    "partial", "pedagogical_general", "restricted_no_fabrication", "recommended_only",
                }:
                    availability_state = "limited"
                else:
                    availability_state = "available"
            tools.append({
                "key": key,
                "label": tool_labels[key],
                "available": allowed,
                "mode": mode,
                "availability_state": availability_state,
                "reason_code": value.get("reason_code"),
                "reason": value.get("reason"),
                "action": value.get("action"),
            })
    return {
        "status": status,
        "message": message,
        "snapshot_id": snapshot.get("snapshot_id"),
        "notice_id": snapshot.get("notice_id"),
        "ssot_version": snapshot.get("ssot_version"),
        "document_version": snapshot.get("document_version"),
        "pending_fields": pending_fields,
        "pending_fields_total": len(pending_fields),
        "identified_fields": identified_fields,
        "tools": tools,
    }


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
    document_status: Optional[Dict[str, Any]] = None


@router.get("/current", response_model=ActiveContextResponse)
async def get_current_study_context(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Any:
    """
    Retorna o contexto ativo de preparação do estudante (edital e cargo selecionados).
    Este contexto é a fonte única da verdade para todas as ferramentas da plataforma.
    """
    # 1. Resolução canônica: somente o concurso primário ativo (nunca promove concurso apenas salvo)
    user_exam = await resolve_user_exam_context(db, current_user.id, exam_id=None)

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
    latest_notice = max(ex.notices, key=lambda notice: notice.version_sequence) if ex.notices else None

    # Todos os cargos disponíveis no edital
    current_positions = [
        p for p in (latest_notice.positions if latest_notice else [])
        if _is_selectable_position(p)
    ]
    all_positions = [_position_context_fields(p) for p in current_positions]

    # Cargo selecionado — validado estritamente contra a versão vigente e regra de elegibilidade
    active_pos_obj: Optional[ExamPosition] = None
    active_pos_dict: Optional[Dict[str, Any]] = None
    position_invalidated = False
    if user_exam.position_id:
        p_stmt = select(ExamPosition).where(ExamPosition.id == user_exam.position_id)
        p = (await db.execute(p_stmt)).scalars().first()
        active_pos_obj = resolve_valid_position_for_notice(p, latest_notice)
        if active_pos_obj is not None:
            active_pos_dict = _position_context_fields(active_pos_obj)
        else:
            position_invalidated = True

    ssot_snapshot = None
    if active_pos_obj is not None and latest_notice is not None:
        ssot_snapshot = await get_latest_ssot_snapshot(
            db, ex.id, position_id=active_pos_obj.id, notice_id=latest_notice.id, auto_compute=False,
        )
    disciplines_out = _validated_context_disciplines(ssot_snapshot)

    notice_meta = latest_notice.parsed_metadata if latest_notice else {}

    return ActiveContextResponse(
        has_active_context=True,
        user_exam_id=str(user_exam.id),
        exam={
            "id": str(ex.id),
            "title": ex.title,
            "organization": ex.organization,
            "year": ex.year,
            "state": ex.state,
            "board_name": board_name,
            "notice_number": latest_notice.notice_number if latest_notice else "Não informado",
            "test_date": notice_meta.get("test_date") if ssot_snapshot and ssot_snapshot.get("has_validated_test_date") else None,
            "salary_raw": active_pos_dict.get("salary_raw") if active_pos_dict else None,
            "education_level": active_pos_dict.get("education_level") if active_pos_dict else None,
        },
        position=active_pos_dict,
        available_positions=all_positions,
        disciplines=disciplines_out,
        document_status=(
            {
                "status": "position_invalidated",
                "message": "O cargo selecionado anteriormente pertence a uma versão anterior do edital ou não está mais elegível. Selecione seu cargo novamente para continuar.",
                "pending_fields": [],
                "pending_fields_total": 0,
                "identified_fields": [],
                "tools": [
                    {
                        "key": tkey,
                        "label": tlabel,
                        "available": False,
                        "mode": "position_invalidated",
                        "availability_state": "awaiting_evidence",
                        "reason_code": "POSITION_INVALIDATED",
                        "reason": "O cargo selecionado foi invalidado por retificação ou não está mais elegível. Selecione seu cargo atualizado para liberar esta ferramenta.",
                        "action": {"label": "Selecionar cargo atualizado", "url": "/concursos/disponiveis"},
                    }
                    for tkey, tlabel in (
                        ("edital_verticalizado", "Edital verticalizado"),
                        ("cronograma", "Cronograma"),
                        ("questoes_contextuais", "Questões do edital"),
                        ("resumos_edital", "Resumos do edital"),
                        ("flashcards_edital", "Flashcards do edital"),
                        ("mapas_mentais", "Mapas mentais do edital"),
                        ("simulados_edital", "Simulados do edital"),
                    )
                ],
            }
            if position_invalidated
            else _student_document_status(ssot_snapshot)
        ),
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
    ordered_notices = sorted(exam.notices, key=lambda notice: notice.version_sequence, reverse=True) if exam.notices else []
    latest_notice_for_selection = ordered_notices[0] if ordered_notices else None
    all_positions: List[ExamPosition] = [
        position for position in (latest_notice_for_selection.positions if latest_notice_for_selection else [])
        if _is_selectable_position(position)
    ]
    if not all_positions and len(ordered_notices) > 1:
        for fallback_notice in ordered_notices[1:]:
            fb_positions = [
                position for position in (fallback_notice.positions or [])
                if _is_selectable_position(position)
            ]
            if fb_positions:
                latest_notice_for_selection = fallback_notice
                all_positions = fb_positions
                break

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
    elif len(all_positions) == 1:
        chosen_position = all_positions[0]
    elif len(all_positions) > 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": "POSITION_SELECTION_REQUIRED",
                "message": "Selecione o cargo específico para configurar seu contexto de estudo.",
            },
        )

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
    latest_notice = max(exam.notices, key=lambda notice: notice.version_sequence) if exam.notices else None

    positions_list = [
        {
            "id": str(p.id),
            "title": p.title,
            "education_level": "não informado",
            "requirements": "não informado",
            "salary_raw": "não informado",
            "vacancies_direct": 0,
            "vacancies_cr": False,
        }
        for p in all_positions
    ]

    ssot_snapshot = None
    if chosen_position and latest_notice:
        ssot_snapshot = await get_latest_ssot_snapshot(
            db, exam.id, position_id=chosen_position.id, notice_id=latest_notice.id, auto_compute=False,
        )
    disciplines_out = _validated_context_disciplines(ssot_snapshot)

    pos_title = chosen_position.title if chosen_position else "Cargo não selecionado"

    return ActiveContextResponse(
        has_active_context=True,
        user_exam_id=str(ue.id),
        message=(
            "Conteúdo oficial disponível para o cargo selecionado."
            if ssot_snapshot and ssot_snapshot.get("has_validated_syllabus")
            else "Cargo vinculado; o conteúdo oficial ainda aguarda validação documental."
        ),
        confirmation_banner={
            "title": (
                "Preparação disponível"
                if ssot_snapshot and ssot_snapshot.get("has_validated_syllabus") and user_plan
                else "Validação documental em andamento"
            ),
            "edital": exam.title,
            "cargo": pos_title,
            "subtext": (
                "O conteúdo validado está associado ao cargo selecionado."
                if ssot_snapshot and ssot_snapshot.get("has_validated_syllabus") and user_plan
                else "As ferramentas oficiais serão liberadas conforme as evidências do edital forem validadas."
            ),
        },
        exam={
            "id": str(exam.id),
            "title": exam.title,
            "organization": exam.organization,
            "year": exam.year,
            "state": exam.state,
            "board_name": board_name,
            "notice_number": latest_notice.notice_number if latest_notice else "Não informado",
        },
        position=_position_context_fields(chosen_position) if chosen_position else None,
        available_positions=positions_list,
        disciplines=disciplines_out,
        document_status=_student_document_status(ssot_snapshot),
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

    latest_notice = max(exam.notices, key=lambda notice: notice.version_sequence) if exam.notices else None
    positions = [
        _position_context_fields(p) for p in (latest_notice.positions if latest_notice else [])
        if _is_selectable_position(p)
    ]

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
    Verifica se um edital já foi ingerido e processado na base da MOY.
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
    latest_notice = max(found_exam.notices, key=lambda notice: notice.version_sequence) if found_exam.notices else None
    positions = [
        _position_context_fields(p) for p in (latest_notice.positions if latest_notice else [])
        if _is_selectable_position(p)
    ]

    return {
        "found": True,
        "message": "Edital localizado na base oficial da MOY. Selecione seu cargo e sua área para personalizar sua preparação.",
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
