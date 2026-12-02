"""FSRS Engine (Free Spaced Repetition Scheduler)

Motor matemático de repetição espaçada adaptativo de alta performance.
Supera os algoritmos clássicos (SM-2 / SuperMemo) modelando explicitamente:
- S (Stability): Estabilidade da memória (dias até retenção cair para 90%)
- D (Difficulty): Dificuldade intrínseca do card (escala 1.0 a 10.0)
- R (Retrievability): Probabilidade atual de recordação
"""
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import math
from typing import Optional, Tuple


@dataclass
class FSRSParameters:
    # Coeficientes padrão otimizados do FSRS v4/v5
    w0: float = 0.4    # S inicial para Again
    w1: float = 1.18   # S inicial para Hard
    w2: float = 3.14   # S inicial para Good
    w3: float = 15.47  # S inicial para Easy
    w4: float = 7.29   # D inicial base
    w5: float = 0.72   # Sensibilidade de D inicial ao Rating
    w6: float = 0.53   # Ajuste de D em revisões
    w7: float = 0.09   # Reversão à média de D
    w8: float = 1.62   # Multiplicador base de crescimento de S
    w9: float = 0.19   # Atenuação de S por S atual
    w10: float = 0.99  # Bônus por baixa retrievability no momento da revisão
    w11: float = 2.05  # Fator de recuperação em esquecimento
    w12: float = 0.15  # Atenuação de esquecimento por D
    request_retention: float = 0.90  # Retenção alvo (90%)


@dataclass
class FSRSCardState:
    stability: float
    difficulty: float
    reps: int
    lapses: int
    state: str  # "new", "learning", "review", "relearning"
    next_review_at: datetime
    last_review_at: Optional[datetime]


class FSRSEngine:
    def __init__(self, params: Optional[FSRSParameters] = None):
        self.p = params or FSRSParameters()

    def calculate_retrievability(self, stability: float, elapsed_days: float) -> float:
        """Calcula a probabilidade de recordação no instante atual (0.0 a 1.0)."""
        if elapsed_days <= 0:
            return 1.0
        if stability <= 0:
            return 0.0
        # R(t, S) = (1 + 19/81 * (t / S))^(-0.5) aproximado pelo decaimento exponencial
        return math.pow(1.0 + (19.0 / 81.0) * (elapsed_days / stability), -0.5)

    def calculate_interval(self, stability: float) -> int:
        """Calcula o intervalo em dias para a próxima revisão com base na retenção desejada."""
        # Se R alvo for 0.9, o intervalo é exatamente S dias
        factor = (math.pow(self.p.request_retention, -2.0) - 1.0) * (81.0 / 19.0)
        interval = max(1, round(stability * factor))
        return interval

    def process_review(
        self,
        current_state: FSRSCardState,
        rating: str,  # "again", "hard", "good", "easy"
        review_time: Optional[datetime] = None,
    ) -> FSRSCardState:
        """Processa uma revisão e retorna o novo estado FSRS atualizado."""
        now = review_time or datetime.now(timezone.utc)
        grade_map = {"again": 1, "hard": 2, "good": 3, "easy": 4}
        g = grade_map.get(rating.lower(), 3)

        elapsed_days = 0.0
        if current_state.last_review_at is not None:
            delta = now - current_state.last_review_at
            elapsed_days = max(0.0, delta.total_seconds() / 86400.0)

        # Se for primeira vez (card NEW)
        if current_state.state == "new" or current_state.reps == 0:
            initial_d = self.p.w4 - (g - 3) * self.p.w5
            new_difficulty = max(1.0, min(10.0, initial_d))

            init_s_map = {1: self.p.w0, 2: self.p.w1, 3: self.p.w2, 4: self.p.w3}
            new_stability = max(0.1, init_s_map.get(g, self.p.w2))

            if g == 1:
                new_state = "learning"
                interval_days = 1
                new_lapses = current_state.lapses + 1
            else:
                new_state = "review"
                interval_days = self.calculate_interval(new_stability)
                new_lapses = current_state.lapses

            new_reps = current_state.reps + 1
            next_date = now + timedelta(days=interval_days)

            return FSRSCardState(
                stability=round(new_stability, 3),
                difficulty=round(new_difficulty, 2),
                reps=new_reps,
                lapses=new_lapses,
                state=new_state,
                next_review_at=next_date,
                last_review_at=now,
            )

        # Atualização para card em REVIEW ou RELEARNING
        current_r = self.calculate_retrievability(current_state.stability, elapsed_days)

        # 1. Nova Dificuldade
        mean_reversion_d0 = self.p.w4
        next_d = current_state.difficulty - self.p.w6 * (g - 3)
        merged_d = self.p.w7 * mean_reversion_d0 + (1 - self.p.w7) * next_d
        new_difficulty = max(1.0, min(10.0, merged_d))

        # 2. Nova Estabilidade
        if g == 1:
            # Lapso de memória (Again)
            new_lapses = current_state.lapses + 1
            new_state = "relearning"
            # Redução de estabilidade pós-esquecimento
            fail_s = self.p.w11 * math.pow(new_difficulty, -self.p.w12) * math.pow(current_state.stability, 0.2)
            new_stability = max(0.2, min(current_state.stability * 0.5, fail_s))
            interval_days = 1
        else:
            # Sucesso no recall (Hard, Good ou Easy)
            new_lapses = current_state.lapses
            new_state = "review"
            hard_penalty = 1.0 if g > 2 else 0.8
            easy_bonus = 1.3 if g == 4 else 1.0

            s_growth = (
                math.exp(self.p.w8)
                * (11.0 - new_difficulty)
                * math.pow(current_state.stability, -self.p.w9)
                * (math.exp((1.0 - current_r) * self.p.w10) - 1.0)
            )
            multiplier = 1.0 + s_growth * hard_penalty * easy_bonus
            new_stability = max(current_state.stability + 0.1, current_state.stability * multiplier)
            interval_days = self.calculate_interval(new_stability)

        new_reps = current_state.reps + 1
        next_date = now + timedelta(days=interval_days)

        return FSRSCardState(
            stability=round(new_stability, 3),
            difficulty=round(new_difficulty, 2),
            reps=new_reps,
            lapses=new_lapses,
            state=new_state,
            next_review_at=next_date,
            last_review_at=now,
        )


fsrs_engine = FSRSEngine()
