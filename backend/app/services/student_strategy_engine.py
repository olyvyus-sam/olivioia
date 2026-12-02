import logging
from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.board_intelligence import BoardIntelligenceProfile, StudentBoardStrategy
from app.models.catalog import UserExam
from app.models.exam import Discipline, Exam, ExamBoard, Topic
from app.models.question import Question, QuestionAttempt

logger = logging.getLogger("student_strategy_engine")


class StudentStrategyEngineService:
    """
    Motor de Estratégia Personalizada do Estudante:
    - Cruza os pesos do edital vigente com os padrões reais da banca examinadora e o histórico de acertos do estudante.
    - Classifica assuntos por categorias de prioridade transparentes:
      * Muito Alta
      * Alta
      * Moderada
      * Menor
    - Gera recomendações práticas imediatas de treino.
    """

    @classmethod
    async def generate_student_strategy(
        cls,
        session: AsyncSession,
        user_id: UUID,
        board_id: UUID,
        exam_id: Optional[UUID] = None,
    ) -> StudentBoardStrategy:
        """Gera a estratégia individualizada do estudante."""

        # 1. Busca perfil da banca consolidado
        prof_stmt = select(BoardIntelligenceProfile).where(
            BoardIntelligenceProfile.board_id == board_id,
            BoardIntelligenceProfile.discipline_name == None,  # Perfil global da banca
        )
        prof_res = await session.execute(prof_stmt)
        board_profile = prof_res.scalar_one_or_none()

        topic_freqs = board_profile.topic_frequencies if board_profile else {}

        # 2. Busca histórico de respostas do estudante
        attempts_stmt = (
            select(
                Question.taxonomic_metadata,
                QuestionAttempt.is_correct,
            )
            .join(Question, QuestionAttempt.question_id == Question.id)
            .where(QuestionAttempt.user_id == user_id)
        )
        att_res = await session.execute(attempts_stmt)
        attempts = att_res.all()

        # Calcula taxa de acerto por assunto
        topic_stats = {}
        for meta, is_correct in attempts:
            topic = (meta or {}).get("assunto")
            if not topic:
                continue
            if topic not in topic_stats:
                topic_stats[topic] = {"total": 0, "correct": 0}
            topic_stats[topic]["total"] += 1
            if is_correct:
                topic_stats[topic]["correct"] += 1

        # 3. Categorização em Matriz de Prioridade
        priority_matrix = {
            "muito_alta": [],
            "alta": [],
            "moderada": [],
            "menor": [],
        }

        weaknesses = []
        recommended_actions = []

        all_topics = set(topic_freqs.keys()) | set(topic_stats.keys())
        if not all_topics:
            # Fallback com tópicos comuns caso a base esteja no início
            all_topics = {"Interpretação de Texto", "Sintaxe", "Atos Administrativos", "Licitações"}

        for t_name in all_topics:
            banca_data = topic_freqs.get(t_name, {"percentage": 10.0, "count": 1, "trend": "estável"})
            banca_pct = banca_data.get("percentage", 10.0)
            trend = banca_data.get("trend", "estável")

            user_data = topic_stats.get(t_name, {"total": 0, "correct": 0})
            user_total = user_data["total"]
            accuracy_pct = round((user_data["correct"] / user_total * 100), 1) if user_total > 0 else None

            # Cálculo de score de prioridade: Frequência da banca (45%) + Fraqueza do estudante (40%) + Tendência (15%)
            acc_penalty = (100 - accuracy_pct) if accuracy_pct is not None else 50.0
            trend_bonus = 20.0 if trend == "alta" else (0.0 if trend == "estável" else -10.0)
            score = (banca_pct * 0.45) + (acc_penalty * 0.40) + trend_bonus

            item = {
                "assunto": t_name,
                "frequencia_banca_pct": banca_pct,
                "tendencia_banca": trend,
                "questoes_respondidas": user_total,
                "taxa_acerto_pct": accuracy_pct,
                "score_prioridade": round(score, 1),
            }

            if score >= 45.0:
                item["categoria"] = "Muito Alta"
                if accuracy_pct is not None and accuracy_pct < 60:
                    item["motivo"] = f"Alta incidência histórica na banca ({banca_pct}%) e seu acerto atual está em {accuracy_pct}%."
                    weaknesses.append(f"{t_name} (Acerto: {accuracy_pct}%)")
                else:
                    item["motivo"] = f"Assunto de máxima relevância para a banca ({banca_pct}%) e tendência {trend}."
                priority_matrix["muito_alta"].append(item)

            elif score >= 30.0:
                item["categoria"] = "Alta"
                item["motivo"] = f"Cobrança recorrente ({banca_pct}%) que impacta diretamente a pontuação da prova."
                priority_matrix["alta"].append(item)

            elif score >= 15.0:
                item["categoria"] = "Moderada"
                item["motivo"] = "Cobrança moderada. Mantenha revisões espaçadas para consolidar a retenção."
                priority_matrix["moderada"].append(item)

            else:
                item["categoria"] = "Menor"
                item["motivo"] = "Menor frequência histórica, mas presente no edital. Estudo direcionado a pontos essenciais."
                priority_matrix["menor"].append(item)

        # Ordena cada categoria por score descrescente
        for cat in priority_matrix:
            priority_matrix[cat].sort(key=lambda x: x["score_prioridade"], reverse=True)

        # Recomendações de Ação Direta
        if priority_matrix["muito_alta"]:
            top_urgent = priority_matrix["muito_alta"][0]["assunto"]
            recommended_actions.append(
                f"Treinar 15 questões de '{top_urgent}' com foco no estilo da banca hoje."
            )
        if weaknesses:
            recommended_actions.append(
                f"Revisar conceitos-chave e distratores em: {weaknesses[0]}."
            )
        recommended_actions.append(
            "Realizar simulado direcionado de 20 questões combinando os tópicos de Prioridade Muito Alta."
        )

        # 4. Salva ou Atualiza
        strat_stmt = select(StudentBoardStrategy).where(
            StudentBoardStrategy.user_id == user_id,
            StudentBoardStrategy.board_id == board_id,
            StudentBoardStrategy.exam_id == exam_id,
        )
        existing_strat = (await session.execute(strat_stmt)).scalar_one_or_none()

        if existing_strat:
            existing_strat.priority_matrix = priority_matrix
            existing_strat.student_weaknesses = {"top_weaknesses": weaknesses}
            existing_strat.recommended_actions = recommended_actions
            strategy_obj = existing_strat
        else:
            strategy_obj = StudentBoardStrategy(
                user_id=user_id,
                board_id=board_id,
                exam_id=exam_id,
                priority_matrix=priority_matrix,
                student_weaknesses={"top_weaknesses": weaknesses},
                recommended_actions=recommended_actions,
            )
            session.add(strategy_obj)

        await session.commit()
        await session.refresh(strategy_obj)
        logger.info(f"[StudentStrategyEngine] Estratégia gerada para user {user_id} e banca {board_id}.")
        return strategy_obj


student_strategy_engine = StudentStrategyEngineService()
