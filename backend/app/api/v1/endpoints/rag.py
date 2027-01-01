from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.document import RAGQueryLog
from app.models.user import User
from app.models.catalog import UserExam
from app.schemas.document import RAGQueryRequest, RAGQueryResponse
from app.services.access_control import access_control_service
from app.services.rag_engine import rag_engine

router = APIRouter()


@router.post("/query", response_model=RAGQueryResponse)
async def query_tutor_rag(
    request: RAGQueryRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Submete uma dúvida pedagógica ao Tutor IA.
    Valida direito de acesso ativo (7 dias grátis / assinatura / admin) antes de executar IA.
    """
    await access_control_service.enforce_active_access(db, current_user)

    from app.api.v1.endpoints.context import resolve_user_exam_context
    active = await resolve_user_exam_context(db, current_user.id, request.exam_id)
    if request.exam_id and not active:
        raise HTTPException(404, "Concurso indisponível.")
    target_exam_id = active.exam_id if active else None
    target_pos_id = active.position_id if active else None

    result = await rag_engine.execute_hybrid_rag(
        db=db,
        user_id=current_user.id,
        query=request.query,
        exam_id=target_exam_id,
        discipline_id=request.discipline_id,
        position_id=target_pos_id,
        study_mode=request.study_mode,
        top_k=request.top_k,
    )
    return RAGQueryResponse(
        query=result["query"],
        answer=result["answer"],
        citations=result["citations"],
        retrieved_chunks=result["retrieved_chunks"],
        execution_time_ms=result["execution_time_ms"],
        study_mode=result["study_mode"],
        provenance=result.get("provenance", []),
        rip_strategy=result.get("rip_strategy"),
        rip_scenario=result.get("rip_scenario"),
        sources_used=result.get("sources_used", []),
        warnings=result.get("warnings", []),
    )


@router.get("/history")
async def get_rag_history(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    limit: int = 20,
):
    """Histórico preservado: o aluno pode consultar suas perguntas anteriores mesmo após o teste."""
    stmt = (
        select(RAGQueryLog)
        .where(RAGQueryLog.user_id == current_user.id)
        .order_by(RAGQueryLog.created_at.desc())
        .limit(limit)
    )
    res = await db.execute(stmt)
    logs = res.scalars().all()
    return [
        {
            "id": log.id,
            "query": log.query_text,
            "answer": log.generated_answer,
            "citations": log.citations_json.get("citations", []),
            "created_at": log.created_at,
        }
        for log in logs
    ]
