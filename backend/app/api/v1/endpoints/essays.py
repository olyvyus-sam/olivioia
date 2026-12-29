import json
import math
import re
from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.essay import Essay
from app.models.subscription import SubscriptionEvent
from app.models.user import User
from app.schemas.essay import (
    EssayEvaluateRequest,
    EssayRead,
    EssaySuggestTopicsRequest,
    EssayTopicSuggestion,
)
from app.services.access_control import access_control_service
from app.services.entitlement_service import entitlement_service
from app.services.ollama_client import ollama_service

router = APIRouter()


def _extract_json_block(raw: str):
    raw = (raw or "").strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw)
    if fence:
        raw = fence.group(1).strip()
    try:
        return json.loads(raw)
    except Exception:
        m = re.search(r"(\{[\s\S]*\}|\[[\s\S]*\])", raw)
        if m:
            try:
                return json.loads(m.group(1))
            except Exception:
                return None
    return None


@router.post("/suggest-topics", response_model=List[EssayTopicSuggestion])
async def suggest_essay_topics(
    payload: EssaySuggestTopicsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Gera 3 propostas inéditas de redação/discursiva no estilo da banca."""
    await access_control_service.enforce_active_access(db, current_user)

    system_prompt = (
        "Você é um examinador sênior de provas discursivas de concursos públicos brasileiros. "
        "Retorne EXCLUSIVAMENTE um JSON array válido com 3 objetos no formato: "
        '[{"title": "...", "command": "...", "aspects": ["aspecto 1", "aspecto 2", "aspecto 3"]}]. '
        "Sem texto fora do JSON."
    )
    user_prompt = (
        f"Gere 3 propostas de redação/estudo de caso inéditas no padrão da banca {payload.board_name} "
        f"para a área: {payload.area}. Cada proposta deve ter título objetivo, comando da questão e 3 aspectos obrigatórios."
    )
    raw = await ollama_service.generate_chat_response(
        user_prompt=user_prompt, system_prompt=system_prompt, temperature=0.7
    )
    parsed = _extract_json_block(raw)
    if isinstance(parsed, list) and parsed:
        result = []
        for item in parsed[:3]:
            if isinstance(item, dict) and item.get("title"):
                result.append(
                    EssayTopicSuggestion(
                        title=str(item.get("title", "")).strip(),
                        command=str(item.get("command", "")).strip() or "Discorra fundamentadamente sobre o tema proposto.",
                        aspects=[str(a) for a in (item.get("aspects") or [])][:4],
                    )
                )
        if result:
            return result

    return [
        EssayTopicSuggestion(
            title=f"Governança Digital, Transparência e Eficiência na Administração Pública ({payload.board_name})",
            command="Redija texto dissertativo-argumentativo (até 30 linhas) analisando os desafios da transformação digital no setor público brasileiro.",
            aspects=[
                "Princípios constitucionais da eficiência e publicidade (Art. 37 da CF/88)",
                "Proteção de dados pessoais (LGPD) versus transparência ativa",
                "Medidas práticas para inclusão digital e melhoria dos serviços ao cidadão",
            ],
        )
    ]


@router.post("/evaluate", response_model=EssayRead, status_code=status.HTTP_201_CREATED)
async def evaluate_essay(
    payload: EssayEvaluateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Avalia uma redação/discursiva segundo os critérios da banca e persiste no histórico."""
    await access_control_service.enforce_active_access(db, current_user)
    async with entitlement_service.quota_reservation(db, current_user, "essays_per_month"):
        return await _evaluate_reserved(payload, db, current_user)


async def _evaluate_reserved(payload: EssayEvaluateRequest, db: AsyncSession, current_user: User):

    words = [w for w in re.split(r"\s+", payload.essay_text.strip()) if w]
    word_count = len(words)
    estimated_lines = max(1, math.ceil(word_count / 11))

    system_prompt = (
        "Você é um corretor oficial de provas discursivas de concursos públicos brasileiros. "
        "Avalie rigorosamente o texto do candidato e retorne EXCLUSIVAMENTE um JSON válido com as chaves: "
        "criteria_scores (objeto com dominio_tema, estrutura_dissertativa, coesao_coerencia e norma_culta de 0 a 25), "
        "strengths (lista de strings), improvements (lista de strings), "
        "rewritten_excerpt (string com reescrita aprimorada do trecho mais fraco) e general_feedback (string)."
    )
    user_prompt = (
        f"BANCA EXAMINADORA: {payload.board_name}\n"
        f"TEMA PROPOSTO: {payload.topic_title}\n"
        f"EXTENSÃO: {word_count} palavras (~{estimated_lines} linhas)\n\n"
        f"TEXTO DO CANDIDATO:\n{payload.essay_text}"
    )

    raw = await ollama_service.generate_chat_response(
        user_prompt=user_prompt, system_prompt=system_prompt, temperature=0.2, contains_pii=True
    )
    parsed = _extract_json_block(raw)
    criteria = parsed.get("criteria_scores") if isinstance(parsed, dict) else None
    keys = ("dominio_tema", "estrutura_dissertativa", "coesao_coerencia", "norma_culta")
    if not isinstance(criteria, dict) or not all(
        type(criteria.get(key)) in (int, float) and 0 <= criteria[key] <= 25 for key in keys
    ):
        raise HTTPException(502, detail={"code": "ESSAY_EVALUATION_INVALID"})

    criteria_scores = {key: round(criteria[key]) for key in keys}
    total_score = sum(criteria_scores.values())
    strengths = [str(s) for s in (parsed.get("strengths") or [])][:5]
    improvements = [str(s) for s in (parsed.get("improvements") or [])][:6]
    rewritten_excerpt = str(parsed.get("rewritten_excerpt") or "").strip() or None
    general_feedback = str(parsed.get("general_feedback") or "").strip()

    essay = Essay(
        user_id=current_user.id,
        exam_id=payload.exam_id,
        board_name=payload.board_name,
        topic_title=payload.topic_title.strip(),
        essay_text=payload.essay_text.strip(),
        word_count=word_count,
        estimated_lines=estimated_lines,
        total_score=total_score,
        criteria_scores=criteria_scores,
        strengths=strengths,
        improvements=improvements,
        rewritten_excerpt=rewritten_excerpt,
        general_feedback=general_feedback,
    )
    db.add(essay)
    await db.flush()
    await db.refresh(essay)
    return essay


@router.get("", response_model=List[EssayRead])
async def list_my_essays(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Essay).where(Essay.user_id == current_user.id).order_by(desc(Essay.created_at)).limit(50)
    return list((await db.execute(stmt)).scalars().all())


@router.get("/{essay_id}", response_model=EssayRead)
async def get_essay(
    essay_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    essay = (
        await db.execute(select(Essay).where(Essay.id == essay_id, Essay.user_id == current_user.id))
    ).scalar_one_or_none()
    if not essay:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Redação não encontrada.")
    return essay


@router.delete("/{essay_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_essay(
    essay_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    essay = (
        await db.execute(select(Essay).where(Essay.id == essay_id, Essay.user_id == current_user.id).with_for_update())
    ).scalar_one_or_none()
    if not essay:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Redação não encontrada.")
    # Preserve only the unit of usage at the original cycle timestamp, never the text.
    # Concurrent deletes must not create two units.
    db.add(SubscriptionEvent(user_id=current_user.id, event_type="ESSAY_USAGE_RETAINED",
                             created_at=essay.created_at, event_metadata={"amount": 1}))
    await db.delete(essay)
    await db.commit()
