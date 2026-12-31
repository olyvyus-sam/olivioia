import hashlib
import re
import unicodedata
from datetime import datetime, timezone
from typing import Iterable, List, Sequence, Set, Tuple
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.content_access import reusable_question
from app.models.question import Question, QuestionAttempt, UserQuestionExposure

_FAKE_PREFIX_RE = re.compile(r"^\s*\[T[óo]pico:[^\]]*\]\s*", re.IGNORECASE)
_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


def canonical_statement_signature(statement: str) -> str:
    """
    Gera assinatura canônica estável de um enunciado:
    - remove prefixos artificiais antigos '[Tópico: ... • Questão #...]'
    - remove acentos, pontuação e espaços extras
    - retorna SHA-256 para bloquear cópias com UUIDs diferentes
    """
    text = (statement or "").strip()
    text = _FAKE_PREFIX_RE.sub("", text)
    text = unicodedata.normalize("NFKD", text)
    text = "".join(ch for ch in text if not unicodedata.combining(ch)).lower()
    text = _NON_ALNUM_RE.sub(" ", text).strip()
    # Usa núcleo semântico dos primeiros 240 chars normalizados (pega variações mínimas de final)
    core = text[:240]
    return hashlib.sha256(core.encode("utf-8")).hexdigest()


async def get_user_excluded_ids_and_signatures(
    db: AsyncSession,
    user_id: UUID,
) -> Tuple[Set[UUID], Set[str]]:
    """
    Retorna TODOS os IDs e assinaturas de enunciados já respondidos OU já exibidos ao aluno.
    """
    excluded_ids: Set[UUID] = set()
    excluded_sigs: Set[str] = set()

    att_rows = (
        await db.execute(
            select(QuestionAttempt.question_id, Question.statement)
            .where(reusable_question(user_id))
            .join(Question, Question.id == QuestionAttempt.question_id)
            .where(QuestionAttempt.user_id == user_id)
        )
    ).all()
    for qid, stmt in att_rows:
        excluded_ids.add(qid)
        if stmt:
            excluded_sigs.add(canonical_statement_signature(stmt))

    exp_rows = (
        await db.execute(
            select(UserQuestionExposure.question_id, Question.statement)
            .where(reusable_question(user_id))
            .join(Question, Question.id == UserQuestionExposure.question_id)
            .where(UserQuestionExposure.user_id == user_id)
        )
    ).all()
    for qid, stmt in exp_rows:
        excluded_ids.add(qid)
        if stmt:
            excluded_sigs.add(canonical_statement_signature(stmt))

    return excluded_ids, excluded_sigs


def filter_unseen_unique_questions(
    questions: Sequence[Question],
    excluded_ids: Set[UUID],
    excluded_sigs: Set[str],
    limit: int,
) -> List[Question]:
    """
    Seleciona até `limit` questões estritamente inéditas para o aluno (por ID e por texto canônico)
    e sem duplicatas internas no lote.
    """
    selected: List[Question] = []
    batch_sigs: Set[str] = set()

    for q in questions:
        if len(selected) >= limit:
            break
        if q.id in excluded_ids:
            continue
        # Ignora questões antigas poluídas com prefixo artificial repetitivo
        if q.statement and _FAKE_PREFIX_RE.match(q.statement):
            continue
        sig = canonical_statement_signature(q.statement or "")
        if sig in excluded_sigs or sig in batch_sigs:
            continue
        batch_sigs.add(sig)
        selected.append(q)

    return selected


async def record_practice_exposures(
    db: AsyncSession,
    user_id: UUID,
    question_ids: Iterable[UUID],
) -> None:
    """Persiste a exposição de todas as questões entregues na geração normal."""
    ids = list(dict.fromkeys(question_ids))
    if not ids:
        return

    now_utc = datetime.now(timezone.utc)
    existing_res = await db.execute(
        select(UserQuestionExposure).where(
            UserQuestionExposure.user_id == user_id,
            UserQuestionExposure.question_id.in_(ids),
        )
    )
    exp_map = {e.question_id: e for e in existing_res.scalars().all()}

    for qid in ids:
        exp = exp_map.get(qid)
        if not exp:
            db.add(
                UserQuestionExposure(
                    user_id=user_id,
                    question_id=qid,
                    seen_in_practice_count=1,
                    review_served_count=0,
                    last_seen_at=now_utc,
                )
            )
        else:
            exp.seen_in_practice_count = (exp.seen_in_practice_count or 0) + 1
            exp.last_seen_at = now_utc

    await db.commit()
