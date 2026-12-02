"""Performance Analyzer Service

Motor de diagnóstico pedagógico e análise adaptativa de desempenho.
Identifica lacunas de aprendizagem, curva de retenção de memória e gera recomendações prescritivas.
"""
from dataclasses import dataclass
from typing import Any, Dict, List, Optional


@dataclass
class TopicPerformance:
    topic_id: str
    topic_title: str
    discipline_title: str
    total_questions: int
    correct_questions: int
    accuracy_rate: float
    flashcards_reviewed: int
    mastery_score: float  # 0.0 a 100.0%
    is_weak_point: bool


class PerformanceAnalyzerService:
    def calculate_topic_mastery(
        self,
        total_questions: int,
        correct_questions: int,
        flashcard_reps: int,
        flashcard_lapses: int,
    ) -> float:
        """
        Calcula o índice de domínio (0.0 a 100.0%) combinando acurácia em questões (70%)
        e retenção consistente em flashcards (30%).
        """
        if total_questions == 0 and flashcard_reps == 0:
            return 0.0

        # Componente de questões (peso 0.70)
        q_rate = (correct_questions / total_questions * 100.0) if total_questions > 0 else 0.0

        # Componente de retenção em flashcards (peso 0.30)
        if flashcard_reps > 0:
            fc_retention = max(0.0, (flashcard_reps - flashcard_lapses) / flashcard_reps * 100.0)
        else:
            fc_retention = q_rate # Neutro se ainda não tiver flashcards

        mastery = (q_rate * 0.70) + (fc_retention * 0.30)
        return round(min(100.0, max(0.0, mastery)), 1)

    def analyze_student_profile(
        self,
        questions_history: List[Dict[str, Any]],
        flashcards_history: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """
        Gera o diagnóstico completo do aluno:
        - Taxa global de acerto
        - Desempenho por disciplina
        - Tópicos críticos (< 60% de acerto)
        - Recomendações pedagógicas prescritivas
        """
        total_q = len(questions_history)
        correct_q = sum(1 for q in questions_history if q.get("is_correct", False))
        global_accuracy = (correct_q / total_q * 100.0) if total_q > 0 else 0.0

        # Agrupamento por disciplina e tópicos
        discipline_stats: Dict[str, Dict[str, Any]] = {}
        topic_stats: Dict[str, Dict[str, Any]] = {}

        for q in questions_history:
            d_name = q.get("discipline_name", "Geral")
            t_name = q.get("topic_name", "Geral")
            is_c = bool(q.get("is_correct", False))

            if d_name not in discipline_stats:
                discipline_stats[d_name] = {"total": 0, "correct": 0}
            discipline_stats[d_name]["total"] += 1
            if is_c:
                discipline_stats[d_name]["correct"] += 1

            t_key = f"{d_name} - {t_name}"
            if t_key not in topic_stats:
                topic_stats[t_key] = {
                    "discipline": d_name,
                    "topic": t_name,
                    "total": 0,
                    "correct": 0,
                    "flashcards_reviewed": 0,
                    "flashcards_lapses": 0,
                }
            topic_stats[t_key]["total"] += 1
            if is_c:
                topic_stats[t_key]["correct"] += 1

        # Incorpora flashcards aos tópicos
        for fc in flashcards_history:
            d_name = fc.get("discipline_name", "Geral")
            t_name = fc.get("topic_name", "Geral")
            t_key = f"{d_name} - {t_name}"
            if t_key in topic_stats:
                topic_stats[t_key]["flashcards_reviewed"] += fc.get("reps", 0)
                topic_stats[t_key]["flashcards_lapses"] += fc.get("lapses", 0)

        # Identificação de tópicos fracos / críticos
        weak_topics: List[Dict[str, Any]] = []
        for t_key, stat in topic_stats.items():
            acc = (stat["correct"] / stat["total"] * 100.0) if stat["total"] > 0 else 0.0
            mastery = self.calculate_topic_mastery(
                stat["total"],
                stat["correct"],
                stat["flashcards_reviewed"],
                stat["flashcards_lapses"],
            )

            is_weak = stat["total"] >= 2 and (acc < 60.0 or mastery < 55.0)
            item_data = {
                "name": t_key,
                "discipline": stat["discipline"],
                "topic": stat["topic"],
                "total_questions": stat["total"],
                "accuracy_rate": round(acc, 1),
                "mastery_score": mastery,
                "is_weak": is_weak,
            }
            if is_weak:
                weak_topics.append(item_data)

        # Ordena tópicos fracos do pior para o melhor
        weak_topics.sort(key=lambda x: x["accuracy_rate"])

        # Disciplinas consolidadas
        disciplines_summary = []
        for d_name, s in discipline_stats.items():
            rate = (s["correct"] / s["total"] * 100.0) if s["total"] > 0 else 0.0
            disciplines_summary.append({
                "discipline": d_name,
                "total_questions": s["total"],
                "correct_questions": s["correct"],
                "accuracy_rate": round(rate, 1),
            })
        disciplines_summary.sort(key=lambda x: x["accuracy_rate"], reverse=True)

        # Diagnóstico e Recomendações
        recommendations: List[str] = []
        if weak_topics:
            worst = weak_topics[0]
            recommendations.append(
                f"Alerta Pedagógico: Seu índice de acerto em '{worst['name']}' está em apenas {worst['accuracy_rate']}%. "
                f"Recomendamos gerar um 'Quadro Comparativo' ou 'Resumo Objetivo' deste tema no menu Resumos."
            )
            recommendations.append(
                f"Pratique recuperação ativa: crie uma bateria de 10 questões de nível 2 e 3 focada em '{worst['topic']}'."
            )
        elif global_accuracy >= 80.0:
            recommendations.append(
                "Excelente consistência! Você está acima do corte da maioria das bancas. Avance para simulados cronometrados completos."
            )
        else:
            recommendations.append(
                "Mantenha a frequência diária de estudos e resolva no mínimo 20 questões por dia para consolidar o aprendizado."
            )

        return {
            "total_questions_answered": total_q,
            "total_questions_correct": correct_q,
            "global_accuracy_rate": round(global_accuracy, 1),
            "disciplines_performance": disciplines_summary,
            "weak_topics": weak_topics,
            "recommendations": recommendations,
        }


performance_analyzer_service = PerformanceAnalyzerService()
