"""
Endpoints da Fonte Única da Verdade (SSOT), Investigação Documental Autônoma e Governança.
"""

from __future__ import annotations

import uuid
from typing import Annotated, Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.services.access_control import access_control_service
from app.services.document_research_agent import investigate_exam_official_sources
from app.services.ssot_engine import (
    ensure_ssot_schema,
    get_latest_ssot_snapshot,
    run_retroactive_audit,
    validate_and_consolidate_ssot,
)

router = APIRouter()


class InvestigateRequest(BaseModel):
    notice_id: Optional[uuid.UUID] = None
    position_id: Optional[uuid.UUID] = None
    official_url: Optional[str] = None


def _is_admin(user: User) -> bool:
    return str(getattr(getattr(user, "role", ""), "value", getattr(user, "role", ""))).lower() in ("admin", "superadmin", "owner")


@router.get("/exams/{exam_id}")
async def get_exam_ssot(
    exam_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    position_id: Optional[uuid.UUID] = Query(None),
    notice_id: Optional[uuid.UUID] = Query(None),
) -> Dict[str, Any]:
    """Retorna o estado oficial consolidado (SSOT), pendências documentais e prontidão por módulo."""
    await access_control_service.enforce_active_access(db, current_user)
    try:
        ssot = await get_latest_ssot_snapshot(
            db, exam_id, position_id=position_id, notice_id=notice_id, auto_compute=True
        )
    except ValueError as ve:
        msg = str(ve)
        code = status.HTTP_422_UNPROCESSABLE_ENTITY if ("não pertence" in msg or "incompat" in msg.lower()) else status.HTTP_404_NOT_FOUND
        raise HTTPException(status_code=code, detail=msg)

    runs = (
        await db.execute(
            text(
                """
                SELECT id, trigger_source, status, urls_inspected_json, documents_discovered_json,
                       dependencies_resolved, duration_ms, created_at
                FROM exam_research_runs
                WHERE exam_id = :eid AND notice_id IS NOT DISTINCT FROM :nid
                  AND (position_id IS NULL OR position_id = :pid)
                ORDER BY created_at DESC
                LIMIT 5
                """
            ),
            {"eid": exam_id, "nid": uuid.UUID(ssot["notice_id"]) if ssot.get("notice_id") else None,
             "pid": uuid.UUID(ssot["position_id"]) if ssot.get("position_id") else None},
        )
    ).mappings().all()

    return {
        **ssot,
        "recent_research_runs": [
            {
                "id": str(r["id"]),
                "trigger": r["trigger_source"],
                "status": r["status"],
                "urls_inspected_count": len(r["urls_inspected_json"] or []),
                "documents_discovered_count": len(r["documents_discovered_json"] or []),
                "dependencies_resolved": r["dependencies_resolved"],
                "duration_ms": r["duration_ms"],
                "created_at": r["created_at"].isoformat() if r["created_at"] else None,
            }
            for r in runs
        ],
    }


@router.post("/exams/{exam_id}/investigate")
async def trigger_exam_investigation(
    exam_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    payload: Optional[InvestigateRequest] = None,
) -> Dict[str, Any]:
    """Aciona o Agente Autônomo de Investigação Documental para localizar anexos, programas e retificações."""
    await access_control_service.enforce_active_access(db, current_user)
    extra_urls = [payload.official_url.strip()] if (payload and payload.official_url and payload.official_url.strip()) else None
    try:
        return await investigate_exam_official_sources(
            db,
            exam_id,
            user_id=current_user.id,
            position_id=payload.position_id if payload else None,
            notice_id=payload.notice_id if payload else None,
            trigger="user_requested",
            extra_urls=extra_urls,
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(ve))


@router.post("/exams/{exam_id}/revalidate")
async def revalidate_exam_ssot(
    exam_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    position_id: Optional[uuid.UUID] = Query(None),
    notice_id: Optional[uuid.UUID] = Query(None),
) -> Dict[str, Any]:
    """Reexecuta a validação em 8 camadas e publica uma nova versão controlada na SSOT."""
    await access_control_service.enforce_active_access(db, current_user)
    try:
        return await validate_and_consolidate_ssot(
            db, exam_id, position_id=position_id, notice_id=notice_id, trigger="manual_revalidation"
        )
    except ValueError as ve:
        msg = str(ve)
        code = status.HTTP_422_UNPROCESSABLE_ENTITY if ("não pertence" in msg or "incompat" in msg.lower()) else status.HTTP_404_NOT_FOUND
        raise HTTPException(status_code=code, detail=msg)


@router.get("/admin/overview")
async def admin_ssot_overview(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Painel de Governança Documental (Admin): auditoria retroativa, pendências, conflitos e investigações."""
    if not _is_admin(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso restrito a administradores.")
    await ensure_ssot_schema(db)
    audit = await run_retroactive_audit(db)
    open_deps = (
        await db.execute(
            text(
                """
                SELECT count(*) FROM exam_document_dependencies
                WHERE resolution_status NOT IN ('RESOLVED_AUTO', 'RESOLVED_USER')
                """
            )
        )
    ).scalar() or 0
    open_conflicts = (
        await db.execute(text("SELECT count(*) FROM exam_conflicts WHERE status = 'OPEN'"))
    ).scalar() or 0
    research_total = (
        await db.execute(text("SELECT count(*) FROM exam_research_runs"))
    ).scalar() or 0
    return {
        **audit,
        "open_dependencies_total": int(open_deps),
        "open_conflicts_total": int(open_conflicts),
        "research_runs_total": int(research_total),
    }


@router.get("/copilot/next-action")
async def get_study_copilot_next_action(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    exam_id: Optional[uuid.UUID] = Query(None),
    available_minutes: int = Query(30, ge=5, le=240),
) -> Dict[str, Any]:
    """
    Olivio Study Copilot (Meu Orientador de Estudos):
    Determina a próxima atividade pedagógica recomendada com justificativa baseada
    exclusivamente em dados reais (SSOT, pendências documentais, erros, revisões e plano).
    """
    await access_control_service.enforce_active_access(db, current_user)
    await ensure_ssot_schema(db)

    # 1. Identifica o concurso ativo do estudante
    if not exam_id:
        row_ue = (
            await db.execute(
                text(
                    """
                    SELECT exam_id, position_id FROM user_exams
                    WHERE user_id = :uid
                    ORDER BY is_primary DESC, updated_at DESC NULLS LAST, created_at DESC
                    LIMIT 1
                    """
                ),
                {"uid": current_user.id},
            )
        ).mappings().first()
        if not row_ue:
            return {
                "student_state": "no_exam",
                "title": "Escolha ou envie seu primeiro edital",
                "justification": "Você ainda não vinculou um concurso aos seus estudos. Ao escolher um edital, organizamos automaticamente seus conteúdos e metas.",
                "basis": "estado_inicial",
                "cta_label": "Explorar concursos disponíveis",
                "cta_url": "/concursos/disponiveis",
                "estimated_minutes": 5,
                "available_minutes": available_minutes,
                "ssot": None,
            }
        exam_id = row_ue["exam_id"]
        pos_id = row_ue["position_id"]
    else:
        row_ue = (
            await db.execute(
                text("SELECT position_id FROM user_exams WHERE user_id = :uid AND exam_id = :eid LIMIT 1"),
                {"uid": current_user.id, "eid": exam_id},
            )
        ).mappings().first()
        pos_id = row_ue["position_id"] if row_ue else None

    ssot = await get_latest_ssot_snapshot(db, exam_id, position_id=pos_id, auto_compute=True)

    # Compute selectable options using the exact same rule as GET /context/exam/{id}/positions
    # so dashboard count and modal list never diverge.
    pos_rows_all = (
        await db.execute(
            text("""
                SELECT ep.id, ep.validation_status, ep.vacancies_direct, ep.vacancies_cr, ep.test_stages
                FROM exam_positions ep
                JOIN exam_notices en ON en.id = ep.notice_id
                WHERE en.exam_id = :eid
                  AND en.version_sequence = (
                      SELECT MAX(version_sequence) FROM exam_notices WHERE exam_id = :eid
                  )
            """),
            {"eid": exam_id},
        )
    ).mappings().all()

    selectable_rows = []
    for pr in pos_rows_all:
        st = pr["validation_status"]
        prov = ((pr["test_stages"] or {}).get("official_portal_provenance") or {})
        if st == "VALIDATED" or (st == "EXTRACTED" and prov.get("edital_binding_confirmed") is True):
            selectable_rows.append(pr)

    records_total = len(pos_rows_all)
    positions_count = len(selectable_rows)
    open_vacancies_sum = sum(int(pr["vacancies_direct"] or 0) for pr in selectable_rows)
    exam_title = ssot.get("official_facts", {}).get("title") or "seu edital"

    selected_position_label = None
    if pos_id:
        pos_row = (
            await db.execute(
                text("SELECT title, area, locality FROM exam_positions WHERE id = :pid LIMIT 1"),
                {"pid": pos_id},
            )
        ).mappings().first()
        if pos_row:
            selected_position_label = (
                f"{pos_row['title']} — {pos_row['area']}"
                if pos_row.get("area")
                else pos_row["title"]
            )

    # 2a. Se há cargos verificados no edital e o aluno ainda não escolheu
    if not pos_id and positions_count > 0:
        return {
            "student_state": "needs_position_selection",
            "title": "Selecione o cargo que você vai disputar",
            "justification": (
                f"Identificamos {positions_count} opção(ões) oficial(is) de cargo/área vinculadas ao edital. "
                "Selecione seu cargo aqui mesmo para personalizar sua Central de Estudos e o Copiloto."
            ),
            "basis": "dados_oficiais",
            "cta_label": "Selecionar cargo",
            "cta_url": "/concursos/disponiveis",
            "secondary_cta_label": "Abrir documentos do concurso",
            "secondary_cta_url": "/concursos/disponiveis",
            "exam_id": str(exam_id),
            "exam_title": exam_title,
            "positions_count": positions_count,
            "records_total": records_total,
            "open_vacancies_sum": open_vacancies_sum,
            "selected_position_label": None,
            "estimated_minutes": 2,
            "available_minutes": available_minutes,
            "ssot": ssot,
        }

    # 2b. Se não há cargos disponíveis para seleção após a ingestão/busca oficial
    if not pos_id and positions_count == 0:
        return {
            "student_state": "positions_unavailable",
            "title": "Os cargos deste edital ainda não estão disponíveis para seleção",
            "justification": (
                "Ainda não conseguimos confirmar a lista oficial de cargos e vagas deste edital automaticamente. "
                "Abra os documentos do concurso para acompanhar o status da busca oficial ou envie o link/anexo "
                "complementar apenas se a página oficial não estiver disponível."
            ),
            "basis": "situacao_documental",
            "cta_label": "Abrir documentos do concurso",
            "cta_url": "/concursos/disponiveis",
            "exam_id": str(exam_id),
            "exam_title": exam_title,
            "positions_count": 0,
            "selected_position_label": None,
            "estimated_minutes": 3,
            "available_minutes": available_minutes,
            "ssot": ssot,
        }

    # 3. Se o conteúdo programático ainda não foi validado (Fail Closed transparente!)
    if not ssot.get("has_validated_syllabus"):
        pending_title = (
            f"Programa oficial pendente para o cargo selecionado"
            if selected_position_label
            else "Complemente o programa da prova para liberar seu plano"
        )
        pending_just = (
            f"Cargo selecionado: {selected_position_label}. "
            "A geração de plano, resumos e flashcards permanece bloqueada até que o conteúdo programático "
            "oficial desta área seja localizado e validado com fonte comprovada."
            if selected_position_label
            else ssot.get("friendly_message")
        )
        return {
            "student_state": "documentation_incomplete",
            "title": pending_title,
            "justification": pending_just,
            "basis": "situacao_documental",
            "cta_label": "Abrir documentos do concurso",
            "cta_url": "/concursos/disponiveis",
            "exam_id": str(exam_id),
            "exam_title": exam_title,
            "positions_count": positions_count,
            "selected_position_label": selected_position_label,
            "estimated_minutes": 3,
            "available_minutes": available_minutes,
            "ssot": ssot,
        }

    # 4. Verifica erros pendentes no Caderno de Erros ou Flashcards atrasados (ideal para sessões curtas <= 20 min)
    due_flashcards = 0
    try:
        due_flashcards = int(
            (
                await db.execute(
                    text(
                        """
                        SELECT count(*) FROM flashcards
                        WHERE user_id = :uid AND (next_review_at IS NULL OR next_review_at <= NOW())
                        """
                    ),
                    {"uid": current_user.id},
                )
            ).scalar()
            or 0
        )
    except Exception:
        due_flashcards = 0

    recent_errors = 0
    try:
        recent_errors = int(
            (
                await db.execute(
                    text(
                        """
                        SELECT count(*) FROM user_question_attempts
                        WHERE user_id = :uid AND is_correct = FALSE
                        """
                    ),
                    {"uid": current_user.id},
                )
            ).scalar()
            or 0
        )
    except Exception:
        recent_errors = 0

    if available_minutes <= 20 and due_flashcards > 0:
        return {
            "student_state": "ready",
            "title": f"Revisar {min(due_flashcards, 15)} flashcards pendentes",
            "justification": (
                f"Como você tem {available_minutes} minutos disponíveis e {due_flashcards} cartão(ões) aguardando revisão, "
                "revisar agora fortalece sua memória de longo prazo."
            ),
            "basis": "desempenho_e_revisao",
            "cta_label": "Começar revisão rápida",
            "cta_url": "/flashcards",
            "estimated_minutes": min(available_minutes, 15),
            "available_minutes": available_minutes,
            "ssot": ssot,
        }

    if recent_errors >= 3:
        return {
            "student_state": "ready",
            "title": "Recuperar dificuldades no Caderno de Erros",
            "justification": (
                f"Você possui {recent_errors} questão(ões) errada(s) registradas. Revisar seus pontos de dificuldade "
                "é a forma mais rápida de elevar sua pontuação real."
            ),
            "basis": "desempenho_individual",
            "cta_label": "Começar meu estudo",
            "cta_url": "/caderno-erros",
            "estimated_minutes": min(available_minutes, 25),
            "available_minutes": available_minutes,
            "ssot": ssot,
        }

    # 5. Caso contrário, recomenda avançar no Cronograma / Estudo Guiado oficial
    return {
        "student_state": "ready",
        "title": "Avançar no seu plano de estudos oficial",
        "justification": (
            f"Seu edital está validado com {ssot['official_facts'].get('validated_disciplines_count', 0)} disciplina(s) oficial(is). "
            f"Organizamos uma sessão focada de {available_minutes} minutos para avançar no seu cronograma."
        ),
        "basis": "dados_oficiais",
        "cta_label": "Começar meu estudo",
        "cta_url": "/cronograma",
        "estimated_minutes": available_minutes,
        "available_minutes": available_minutes,
        "ssot": ssot,
    }



@router.get("/student/hub")
async def get_student_pedagogical_hub(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    exam_id: Optional[uuid.UUID] = Query(None),
) -> Dict[str, Any]:
    """
    Hub Pedagógico Unificado do Dashboard Adaptativo:
    - Continue de onde parou (última atividade real)
    - Pontos de atenção (tópicos reais com menor aproveitamento)
    - Atualizações oficiais do concurso
    - Replanejamento automático (detecção real de itens atrasados)
    - Relatório semanal inteligente (baseado 100% no histórico real dos últimos 7 dias)
    - Revisão de véspera (quando data oficial da prova <= 14 dias)
    """
    await access_control_service.enforce_active_access(db, current_user)
    await ensure_ssot_schema(db)

    if not exam_id:
        ue = (
            await db.execute(
                text(
                    "SELECT exam_id, position_id FROM user_exams WHERE user_id = :uid "
                    "ORDER BY is_primary DESC, created_at DESC LIMIT 1"
                ),
                {"uid": current_user.id},
            )
        ).mappings().first()
        exam_id = ue["exam_id"] if ue else None

    # 1. Continue de onde parou (sessões / simulados / flashcards / questões)
    continue_activity: Optional[Dict[str, Any]] = None
    try:
        last_sim = (
            await db.execute(
                text(
                    "SELECT id, title, status, created_at FROM simulated_exams "
                    "WHERE user_id = :uid AND status != 'COMPLETED' ORDER BY created_at DESC LIMIT 1"
                ),
                {"uid": current_user.id},
            )
        ).mappings().first()
        if last_sim:
            continue_activity = {
                "type": "simulado",
                "title": last_sim["title"] or "Simulado em andamento",
                "subtitle": "Você iniciou este simulado e pode retomar exatamente de onde parou.",
                "cta_label": "Retomar simulado",
                "cta_url": "/simulados",
            }
    except Exception:
        pass

    if not continue_activity:
        try:
            last_sess = (
                await db.execute(
                    text(
                        "SELECT id, title, created_at FROM study_sessions "
                        "WHERE user_id = :uid ORDER BY created_at DESC LIMIT 1"
                    ),
                    {"uid": current_user.id},
                )
            ).mappings().first()
            if last_sess:
                continue_activity = {
                    "type": "sessao",
                    "title": last_sess["title"] or "Última sessão de estudos",
                    "subtitle": "Continue sua trilha de estudo guiado sem perder seu progresso.",
                    "cta_label": "Retomar sessão",
                    "cta_url": f"/sessao/{last_sess['id']}",
                }
        except Exception:
            pass

    # 2. Pontos de atenção reais (últimas tentativas erradas agrupadas por disciplina/tópico)
    attention_points: List[Dict[str, Any]] = []
    try:
        rows_err = (
            await db.execute(
                text(
                    """
                    SELECT q.discipline_name, q.topic_title,
                           count(*) as total_attempts,
                           sum(CASE WHEN a.is_correct THEN 0 ELSE 1 END) as errors_count
                    FROM user_question_attempts a
                    JOIN questions q ON q.id = a.question_id
                    WHERE a.user_id = :uid
                    GROUP BY q.discipline_name, q.topic_title
                    HAVING sum(CASE WHEN a.is_correct THEN 0 ELSE 1 END) > 0
                    ORDER BY errors_count DESC, total_attempts DESC
                    LIMIT 4
                    """
                ),
                {"uid": current_user.id},
            )
        ).mappings().all()
        for r in rows_err:
            tot = int(r["total_attempts"] or 1)
            errs = int(r["errors_count"] or 0)
            acc = round(((tot - errs) / tot) * 100)
            attention_points.append(
                {
                    "discipline": r["discipline_name"] or "Disciplina do Edital",
                    "topic": r["topic_title"] or "Tópico praticado",
                    "errors_count": errs,
                    "accuracy_percent": acc,
                    "action_url": "/caderno-erros",
                    "action_label": "Revisar no Caderno de Erros",
                }
            )
    except Exception:
        pass

    # 3. Atualizações recentes do concurso ativo
    exam_updates: List[Dict[str, Any]] = []
    try:
        notifs = (
            await db.execute(
                text(
                    "SELECT id, title, message, action_url, created_at FROM notifications "
                    "WHERE user_id = :uid ORDER BY created_at DESC LIMIT 5"
                ),
                {"uid": current_user.id},
            )
        ).mappings().all()
        for n in notifs:
            exam_updates.append(
                {
                    "id": str(n["id"]),
                    "title": n["title"],
                    "message": n["message"],
                    "action_url": n["action_url"] or "/concursos/disponiveis",
                    "created_at": n["created_at"].isoformat() if n["created_at"] else None,
                }
            )
    except Exception:
        pass

    # 4. Replanejamento automático (detecta itens atrasados no cronograma ativo)
    overdue_items = 0
    try:
        overdue_items = int(
            (
                await db.execute(
                    text(
                        """
                        SELECT count(*) FROM study_plan_items spi
                        JOIN study_plans sp ON sp.id = spi.study_plan_id
                        WHERE sp.user_id = :uid AND spi.is_completed = FALSE
                          AND spi.scheduled_date < CURRENT_DATE
                        """
                    ),
                    {"uid": current_user.id},
                )
            ).scalar()
            or 0
        )
    except Exception:
        overdue_items = 0

    replanning = {
        "needed": overdue_items > 0,
        "overdue_items_count": overdue_items,
        "message": (
            f"Identificamos {overdue_items} atividade(s) pendente(s) de dias anteriores. "
            "Podemos redistribuí-las automaticamente para os próximos dias sem sobrecarregar sua rotina."
            if overdue_items > 0
            else "Seu cronograma está em dia."
        ),
    }

    # 5. Relatório Semanal Inteligente (100% baseado no histórico real dos últimos 7 dias)
    q_7d = 0
    q_ok_7d = 0
    try:
        wk = (
            await db.execute(
                text(
                    """
                    SELECT count(*) as tot,
                           COALESCE(sum(CASE WHEN is_correct THEN 1 ELSE 0 END), 0) as ok_cnt
                    FROM user_question_attempts
                    WHERE user_id = :uid AND created_at >= NOW() - INTERVAL '7 days'
                    """
                ),
                {"uid": current_user.id},
            )
        ).mappings().first()
        if wk:
            q_7d = int(wk["tot"] or 0)
            q_ok_7d = int(wk["ok_cnt"] or 0)
    except Exception:
        pass

    acc_7d = round((q_ok_7d / q_7d) * 100) if q_7d > 0 else None
    if q_7d == 0:
        weekly_narrative = "Você ainda não registrou questões respondidas nos últimos 7 dias. Comece com uma sessão curta para gerarmos seu diagnóstico semanal."
    elif attention_points:
        weekly_narrative = (
            f"Nos últimos 7 dias você respondeu {q_7d} questão(ões) com {acc_7d}% de acerto. "
            f"Seu principal ponto de atenção agora é '{attention_points[0]['topic']}' — recomendamos reforçar essa prática esta semana."
        )
    else:
        weekly_narrative = f"Nos últimos 7 dias você respondeu {q_7d} questão(ões) com {acc_7d}% de acerto. Excelente constância!"

    weekly_report = {
        "questions_7d": q_7d,
        "correct_7d": q_ok_7d,
        "accuracy_7d": acc_7d,
        "narrative": weekly_narrative,
    }

    return {
        "exam_id": str(exam_id) if exam_id else None,
        "continue_activity": continue_activity,
        "attention_points": attention_points,
        "exam_updates": exam_updates,
        "replanning": replanning,
        "weekly_report": weekly_report,
    }


@router.post("/student/replan")
async def execute_automatic_replanning(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Redistribui atividades atrasadas não concluídas do aluno para os próximos dias preservando todo o histórico."""
    await access_control_service.enforce_active_access(db, current_user)
    try:
        overdue = (
            await db.execute(
                text(
                    """
                    SELECT spi.id FROM study_plan_items spi
                    JOIN study_plans sp ON sp.id = spi.study_plan_id
                    WHERE sp.user_id = :uid AND spi.is_completed = FALSE
                      AND spi.scheduled_date < CURRENT_DATE
                    ORDER BY spi.scheduled_date ASC
                    """
                ),
                {"uid": current_user.id},
            )
        ).scalars().all()
        for idx, item_id in enumerate(overdue):
            day_offset = idx // 2
            await db.execute(
                text("UPDATE study_plan_items SET scheduled_date = CURRENT_DATE + (:off * INTERVAL '1 day') WHERE id = :iid"),
                {"off": day_offset, "iid": item_id},
            )
        await db.commit()
        return {
            "status": "replanned",
            "rescheduled_count": len(overdue),
            "message": f"{len(overdue)} atividade(s) redistribuída(s) com equilíbrio para os próximos dias.",
        }
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Não foi possível replanejar: {exc}")


class ResolveConflictRequest(BaseModel):
    resolution_note: str


@router.post("/admin/conflicts/{conflict_id}/resolve")
async def admin_resolve_conflict(
    conflict_id: uuid.UUID,
    payload: ResolveConflictRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Resolução auditada de conflito documental (Admin) com revalidação imediata da SSOT."""
    if not _is_admin(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso restrito a administradores.")
    from app.services.ssot_engine import resolve_exam_conflict
    try:
        return await resolve_exam_conflict(
            db,
            conflict_id=conflict_id,
            admin_user_id=current_user.id,
            resolution_note=payload.resolution_note,
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(ve))
