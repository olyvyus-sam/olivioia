import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.board_intelligence import BoardIntelligenceProfile, StudentBoardStrategy
from app.models.exam import Discipline, Topic
from app.models.question import Question, QuestionAttempt
from app.services.board_statistical_engine import board_statistical_engine

logger = logging.getLogger("student_strategy_engine")


class StudentStrategyEngineService:
    """
    Motor de Estratégia Personalizada do Estudante:
    - Cruza o perfil empírico real da banca com o histórico real de tentativas do aluno.
    - Classifica assuntos em Muito Alta, Alta, Moderada e Menor sem inventar tópicos fictícios.
    - Gera recomendações práticas acionáveis vinculadas aos assuntos reais da banca.
    """

    @classmethod
    async def generate_student_strategy(
        cls,
        session: AsyncSession,
        user_id: UUID,
        board_id: UUID,
        exam_id: Optional[UUID] = None,
    ) -> StudentBoardStrategy:
        """Gera a estratégia individualizada do estudante para a banca selecionada."""
        # 1. Garante perfil global da banca atualizado com contagem viva
        from app.services import content_access as access
        live_q_count = (
            await session.execute(
                select(func.count(Question.id)).where(
                    Question.board_id == board_id,
                    access.reusable_question(None),
                )
            )
        ).scalar_one()

        prof_stmt = select(BoardIntelligenceProfile).where(
            BoardIntelligenceProfile.board_id == board_id,
            BoardIntelligenceProfile.discipline_name == None,
        )
        board_profile = (await session.execute(prof_stmt)).scalar_one_or_none()
        if not board_profile or board_profile.sample_questions_count != live_q_count:
            board_profile = await board_statistical_engine.compute_board_profile(
                session=session, board_id=board_id, discipline_name=None
            )

        topic_freqs = board_profile.topic_frequencies if board_profile else {}

        # 2. Busca histórico real de tentativas do estudante com JOIN em Question, Discipline e Topic
        attempts_stmt = (
            select(
                Question.board_id,
                Question.taxonomic_metadata,
                Question.cognitive_skill,
                Discipline.name,
                Topic.title,
                QuestionAttempt.is_correct,
            )
            .join(Question, QuestionAttempt.question_id == Question.id)
            .outerjoin(Discipline, Question.discipline_id == Discipline.id)
            .outerjoin(Topic, Question.topic_id == Topic.id)
            .where(QuestionAttempt.user_id == user_id)
        )
        attempts = (await session.execute(attempts_stmt)).all()

        topic_stats: Dict[str, Dict[str, int]] = {}
        board_attempts_total = 0
        board_attempts_correct = 0

        for q_board_id, meta, cog_skill, rel_disc, rel_topic, is_correct in attempts:
            if q_board_id == board_id:
                board_attempts_total += 1
                if is_correct:
                    board_attempts_correct += 1

            m = meta or {}
            topic_name = (
                (m.get("assunto") or "").strip()
                or (rel_topic or "").strip()
                or (cog_skill or "").strip()
                or (m.get("disciplina") or "").strip()
                or (rel_disc or "").strip()
            )
            if not topic_name:
                continue
            if topic_name not in topic_stats:
                topic_stats[topic_name] = {"total": 0, "correct": 0}
            topic_stats[topic_name]["total"] += 1
            if is_correct:
                topic_stats[topic_name]["correct"] += 1

        # 3. Categorização em Matriz de Prioridade (somente tópicos reais da banca ou respondidos)
        priority_matrix: Dict[str, List[Dict[str, Any]]] = {
            "muito_alta": [],
            "alta": [],
            "moderada": [],
            "menor": [],
        }

        weaknesses: List[str] = []
        weakness_items: List[Dict[str, Any]] = []
        recommended_actions: List[str] = []

        all_topics = list(topic_freqs.keys())
        # Inclui também tópicos onde o aluno errou questões dessa banca, se ainda não estiverem no top 15
        for t_name, st in topic_stats.items():
            if t_name not in topic_freqs and st["total"] > 0 and (st["correct"] / st["total"]) < 0.7:
                all_topics.append(t_name)

        for t_name in all_topics:
            banca_data = topic_freqs.get(t_name, {"percentage": 5.0, "count": 1, "trend": "estável", "discipline": "Geral"})
            banca_pct = float(banca_data.get("percentage", 5.0))
            banca_count = int(banca_data.get("count", 0))
            trend = banca_data.get("trend", "estável")
            disc_label = banca_data.get("discipline", "Geral")

            user_data = topic_stats.get(t_name, {"total": 0, "correct": 0})
            user_total = user_data["total"]
            accuracy_pct = round((user_data["correct"] / user_total * 100), 1) if user_total > 0 else None

            # Score transparente: Incidência na banca + Lacuna pessoal + Tendência
            acc_penalty = (100.0 - accuracy_pct) if accuracy_pct is not None else 55.0
            trend_bonus = 18.0 if trend == "alta" else (0.0 if trend == "estável" else -8.0)
            score = (min(banca_pct, 50.0) * 0.9) + (acc_penalty * 0.45) + trend_bonus

            item = {
                "assunto": t_name,
                "disciplina": disc_label,
                "frequencia_banca_pct": banca_pct,
                "questoes_na_banca": banca_count,
                "tendencia_banca": trend,
                "questoes_respondidas": user_total,
                "taxa_acerto_pct": accuracy_pct,
                "score_prioridade": round(score, 1),
            }

            if accuracy_pct is not None and accuracy_pct < 70.0:
                weaknesses.append(f"{t_name} (Acerto: {accuracy_pct}% em {user_total} questões)")
                weakness_items.append({
                    "assunto": t_name,
                    "disciplina": disc_label,
                    "taxa_acerto_pct": accuracy_pct,
                    "questoes_respondidas": user_total,
                    "frequencia_banca_pct": banca_pct,
                })

            if score >= 42.0 or (accuracy_pct is not None and accuracy_pct < 60.0 and banca_pct >= 5.0):
                item["categoria"] = "Muito Alta"
                if accuracy_pct is not None and accuracy_pct < 70.0:
                    item["motivo"] = (
                        f"Incidência de {banca_pct}% na banca ({banca_count} questões) e seu acerto está em {accuracy_pct}%."
                    )
                else:
                    item["motivo"] = (
                        f"Tema de alta recorrência na banca ({banca_pct}%, {banca_count} questões) e tendência {trend}."
                    )
                priority_matrix["muito_alta"].append(item)
            elif score >= 28.0:
                item["categoria"] = "Alta"
                item["motivo"] = f"Cobrança relevante ({banca_pct}% da amostra) — garanta domínio acima de 80%."
                priority_matrix["alta"].append(item)
            elif score >= 16.0:
                item["categoria"] = "Moderada"
                item["motivo"] = "Incidência intermediária. Mantenha revisões espaçadas (FSRS) para evitar esquecimento."
                priority_matrix["moderada"].append(item)
            else:
                item["categoria"] = "Menor"
                item["motivo"] = "Menor recorrência relativa na amostra atual. Foque nos conceitos essenciais."
                priority_matrix["menor"].append(item)

        for cat in priority_matrix:
            priority_matrix[cat].sort(key=lambda x: x["score_prioridade"], reverse=True)

        # 4. Recomendações táticas concretas
        if weakness_items:
            w0 = sorted(weakness_items, key=lambda x: x["taxa_acerto_pct"])[0]
            recommended_actions.append(
                f"Prioridade zero: resolva 10 questões de '{w0['assunto']}' (seu acerto atual é {w0['taxa_acerto_pct']}%) e revise os erros no Caderno de Erros."
            )
        if priority_matrix["muito_alta"]:
            top_urgent = priority_matrix["muito_alta"][0]
            recommended_actions.append(
                f"Treine '{top_urgent['assunto']}' ({top_urgent['frequencia_banca_pct']}% de incidência na banca) diretamente na aba Treinar."
            )
        if board_attempts_total == 0:
            recommended_actions.append(
                "Resolva ao menos 10 questões desta banca na aba Treinar para calibrar sua taxa real de acertos e detectar lacunas automaticamente."
            )
        else:
            acc_board = round((board_attempts_correct / board_attempts_total) * 100, 1)
            recommended_actions.append(
                f"Seu aproveitamento nesta banca está em {acc_board}% ({board_attempts_correct}/{board_attempts_total}). Faça um simulado adaptativo de 20 questões para testar sob tempo."
            )

        board_accuracy_pct = (
            round((board_attempts_correct / board_attempts_total) * 100, 1)
            if board_attempts_total > 0
            else None
        )

        weaknesses_payload = {
            "top_weaknesses": weaknesses[:8],
            "items": sorted(weakness_items, key=lambda x: x["taxa_acerto_pct"])[:8],
            "board_attempts_total": board_attempts_total,
            "board_attempts_correct": board_attempts_correct,
            "board_accuracy_pct": board_accuracy_pct,
        }

        # 5. Persiste ou atualiza estratégia
        strat_stmt = select(StudentBoardStrategy).where(
            StudentBoardStrategy.user_id == user_id,
            StudentBoardStrategy.board_id == board_id,
            StudentBoardStrategy.exam_id == exam_id,
        )
        existing_strat = (await session.execute(strat_stmt)).scalar_one_or_none()

        if existing_strat:
            existing_strat.priority_matrix = priority_matrix
            existing_strat.student_weaknesses = weaknesses_payload
            existing_strat.recommended_actions = recommended_actions
            existing_strat.calculated_at = datetime.now(timezone.utc)
            strategy_obj = existing_strat
        else:
            strategy_obj = StudentBoardStrategy(
                user_id=user_id,
                board_id=board_id,
                exam_id=exam_id,
                priority_matrix=priority_matrix,
                student_weaknesses=weaknesses_payload,
                recommended_actions=recommended_actions,
            )
            session.add(strategy_obj)

        await session.commit()
        await session.refresh(strategy_obj)
        logger.info(
            f"[StudentStrategyEngine] Estratégia gerada user={user_id} board={board_id} "
            f"(board_attempts={board_attempts_total}, muito_alta={len(priority_matrix['muito_alta'])})."
        )
        return strategy_obj


student_strategy_engine = StudentStrategyEngineService()
