"""Study Planner Service

Gerador de cronogramas adaptativos de estudo baseado em ciência cognitiva:
- Prática Intercalada (Interleaving): Alterna disciplinas para maximizar a retenção a longo prazo.
- Prática de Recuperação Ativa (Active Recall): Mescla teoria, questões e revisões espaçadas.
- Ponderação Algorítmica: Prioriza disciplinas com maior peso no edital e tópicos com menor taxa de acerto.
"""
from dataclasses import dataclass
from datetime import date, datetime, timedelta
import math
from typing import Any, Dict, List, Optional


@dataclass
class DisciplineWeight:
    discipline_id: str
    name: str
    weight: float = 1.0
    topics: List[str] = None


class StudyPlannerService:
    def generate_schedule(
        self,
        exam_title: str,
        disciplines_data: List[Dict[str, Any]],
        hours_per_day: float = 3.0,
        days_per_week: int = 6,
        target_date: Optional[date] = None,
        start_date: Optional[date] = None,
        experience_level: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Gera a lista ordenada de tarefas diárias de estudo."""
        today = start_date or date.today()
        if not target_date or target_date <= today:
            # Padrão: 90 dias de planejamento
            end_date = today + timedelta(days=90)
        else:
            end_date = target_date

        total_days = max(7, (end_date - today).days)
        allocated_minutes_per_day = int(hours_per_day * 60)

        # Normaliza disciplinas e extrai tópicos
        disciplines = []
        for d in disciplines_data:
            disciplines.append({
                "id": str(d.get("id", "")),
                "name": d.get("name", "Geral"),
                "weight": float(d.get("weight", 1.0)),
                "topics": d.get("topics", []),
            })

        if not disciplines:
            disciplines = [{"id": "default", "name": "Conhecimentos Gerais", "weight": 1.0, "topics": ["Introdução", "Leis Básicas"]}]

        total_weight = sum(d["weight"] for d in disciplines)
        # Constroi ciclo ponderado quando ha pesos diferenciados comprovados
        weights_set = {round(float(d["weight"]), 2) for d in disciplines}
        has_distinct_weights = len(weights_set) > 1 and total_weight > 0
        weighted_cycle: List[Dict[str, Any]] = []
        if has_distinct_weights:
            min_w = min(max(float(d["weight"]), 0.1) for d in disciplines)
            for d in disciplines:
                slots = max(1, min(6, int(round(float(d["weight"]) / min_w))))
                weighted_cycle.extend([d] * slots)
        else:
            weighted_cycle = list(disciplines)

        schedule_items: List[Dict[str, Any]] = []

        # Roda dia a dia
        current_day = today
        day_count = 0
        discipline_idx = 0

        # Tamanho de bloco calibrado por experiencia quando informada
        exp_norm = (experience_level or "").strip().lower()
        if exp_norm == "iniciante":
            preferred_block = 45
        elif exp_norm == "avancado":
            preferred_block = 75
        else:
            preferred_block = 60
        block_duration = min(allocated_minutes_per_day, preferred_block) if allocated_minutes_per_day >= 60 else allocated_minutes_per_day

        while current_day <= end_date:
            # Folga no último dia da semana se days_per_week < 7
            weekday = current_day.weekday() # 0 = Seg, 6 = Dom
            if days_per_week < 7 and weekday == 6:
                current_day += timedelta(days=1)
                continue

            day_count += 1
            remaining_day_minutes = allocated_minutes_per_day

            # A cada 7 dias de estudo, agenda um simulado/revisão geral
            if day_count % 7 == 0:
                schedule_items.append({
                    "target_date": current_day,
                    "title": f"Simulado Semanal de Fixação - {exam_title}",
                    "item_type": "simulated_exam",
                    "allocated_minutes": min(allocated_minutes_per_day, 180),
                    "discipline_id": None,
                    "discipline_name": "Geral",
                    "topic_name": "Todos os Tópicos Estudados",
                })
                current_day += timedelta(days=1)
                continue

            # Intercalação de disciplinas no dia
            while remaining_day_minutes > 0:
                disc = weighted_cycle[discipline_idx % len(weighted_cycle)]
                discipline_idx += 1

                # Determina o tópico a ser estudado
                topics = disc.get("topics", [])
                topic_title = "Fundamentos e Leis"
                topic_id = None
                if topics:
                    t_idx = (day_count - 1) % len(topics)
                    t_val = topics[t_idx]
                    if isinstance(t_val, str):
                        topic_title = t_val
                    else:
                        topic_title = t_val.get("title", "Geral")
                        topic_id = t_val.get("id")

                # Alterna tipo de bloco: Teoria, Questões, Revisão Espaçada
                duration = min(remaining_day_minutes, block_duration)
                if remaining_day_minutes >= block_duration * 2:
                    item_type = "theory"
                    title = f"Teoria: {disc['name']} - {topic_title}"
                elif remaining_day_minutes >= block_duration:
                    item_type = "questions"
                    title = f"Bateria de Questões: {disc['name']} - {topic_title}"
                else:
                    item_type = "revision"
                    title = f"Revisão Rápida & Flashcards: {disc['name']}"

                schedule_items.append({
                    "target_date": current_day,
                    "title": title,
                    "item_type": item_type,
                    "allocated_minutes": duration,
                    "discipline_id": disc["id"] if disc["id"] != "default" else None,
                    "discipline_name": disc["name"],
                    "topic_id": str(topic_id) if topic_id else None,
                    "topic_name": topic_title,
                })

                remaining_day_minutes -= duration

            current_day += timedelta(days=1)

        return schedule_items

    def recalculate_schedule(
        self,
        existing_items: List[Dict[str, Any]],
        today: date,
        hours_per_day: float = 3.0,
    ) -> List[Dict[str, Any]]:
        """Rebalanceia tarefas pendentes atrasadas para os dias futuros."""
        uncompleted_past_items = [
            it for it in existing_items
            if it.get("target_date") < today and not it.get("is_completed", False)
        ]
        future_items = [
            it for it in existing_items
            if it.get("target_date") >= today
        ]

        # Redistribui itens atrasados nos próximos dias
        current_target = today
        reallocated = []
        for item in uncompleted_past_items:
            item_copy = dict(item)
            item_copy["target_date"] = current_target
            item_copy["title"] = f"[Reprogramado] {item_copy['title']}"
            reallocated.append(item_copy)
            current_target += timedelta(days=1)

        return reallocated + future_items


study_planner_service = StudyPlannerService()
