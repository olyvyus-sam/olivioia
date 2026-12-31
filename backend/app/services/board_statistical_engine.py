import logging
import re
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.services import content_access as access
from app.models.banca_dna import BancaDNAProfile
from app.models.board_intelligence import BoardIntelligenceProfile, ExamPaper
from app.models.exam import Discipline, ExamBoard, Topic
from app.models.question import Question

logger = logging.getLogger("board_statistical_engine")

_NORMATIVE_PATTERN = re.compile(
    r"\b(art\.?|artigo|lei\s+n[º°]?|decreto|constitui[çc][ãa]o|cf/88|s[úu]mula|resolu[çc][ãa]o|estatuto|c[óo]digo)\b",
    re.IGNORECASE,
)
_CALC_PATTERN = re.compile(r"(\d+\s*%|r\$\s*\d|equa[çc][ãa]o|probabilidade|juros|m[ée]dia|porcentagem|calcul)", re.IGNORECASE)

_MODALITY_LABELS = {
    "multipla_escolha_5": "Múltipla Escolha (5 alt.)",
    "multipla_escolha_4": "Múltipla Escolha (4 alt.)",
    "certo_errado": "Certo ou Errado",
    "discursiva": "Discursiva",
}

_DIFFICULTY_LABELS = {
    1: "Nível 1 (Básico)",
    2: "Nível 2 (Fácil)",
    3: "Nível 3 (Intermediário)",
    4: "Nível 4 (Difícil)",
    5: "Nível 5 (Muito Difícil)",
}


def _clean_text(val: Optional[str]) -> str:
    return (val or "").strip()


class BoardStatisticalEngineService:
    """
    Motor Estatístico Determinístico de Bancas Examinadoras:
    - Executa cálculos matemáticos e agregações reais diretamente sobre o PostgreSQL
      cruzando Question, Discipline, Topic, ExamPaper e BancaDNAProfile.
    - Zero alucinações: NENHUM percentual é inventado.
    - Avalia robustez amostral (alta >= 100, moderada >= 30, limitada < 30).
    """

    @classmethod
    async def compute_board_profile(
        cls,
        session: AsyncSession,
        board_id: UUID,
        discipline_name: Optional[str] = None,
    ) -> BoardIntelligenceProfile:
        """Calcula e persiste o perfil empírico estatístico real de uma banca."""
        board_res = await session.execute(select(ExamBoard).where(ExamBoard.id == board_id))
        board = board_res.scalar_one_or_none()
        if not board:
            raise ValueError(f"Banca não encontrada para o ID {board_id}")

        # Busca questões reais com JOIN relacional em Discipline e Topic
        q_stmt = (
            select(Question, Discipline.name, Topic.title).where(access.reusable_question(None))
            .outerjoin(Discipline, Question.discipline_id == Discipline.id)
            .outerjoin(Topic, Question.topic_id == Topic.id)
            .where(
                Question.board_id == board_id,
                Question.is_annulled == False,
            )
        )
        rows = (await session.execute(q_stmt)).all()

        # Normaliza disciplina/assunto combinando metadados taxonômicos e FK relacional
        enriched_rows = []
        disc_filter = _clean_text(discipline_name).lower()
        for q, rel_disc, rel_topic in rows:
            meta = q.taxonomic_metadata or {}
            eff_disc = _clean_text(meta.get("disciplina")) or _clean_text(rel_disc) or "Conhecimentos Gerais"
            eff_topic = (
                _clean_text(meta.get("assunto"))
                or _clean_text(rel_topic)
                or _clean_text(q.cognitive_skill)
                or eff_disc
            )
            eff_subtopic = _clean_text(meta.get("subassunto"))
            if not eff_subtopic:
                if q.cognitive_skill and _clean_text(q.cognitive_skill).lower() != eff_topic.lower():
                    eff_subtopic = _clean_text(q.cognitive_skill)
                else:
                    eff_subtopic = eff_disc

            if disc_filter:
                if disc_filter not in eff_disc.lower() and eff_disc.lower() not in disc_filter:
                    continue

            enriched_rows.append((q, eff_disc, eff_topic, eff_subtopic))

        total_questions = len(enriched_rows)

        # Provas catalogadas + origens distintas nas questões
        papers = (await session.execute(select(ExamPaper).where(ExamPaper.board_id == board_id))).scalars().all()
        distinct_exam_names = {
            _clean_text(q.official_exam_name)
            for q, _, _, _ in enriched_rows
            if _clean_text(q.official_exam_name) and not q.is_ai_generated
        }
        total_exams = max(len(papers), len(distinct_exam_names))

        years = [p.year for p in papers if p.year]
        for q, _, _, _ in enriched_rows:
            meta_year = (q.taxonomic_metadata or {}).get("ano")
            if isinstance(meta_year, int) and 2000 <= meta_year <= 2030:
                years.append(meta_year)
            elif q.created_at:
                years.append(q.created_at.year)
        if not years:
            years = [datetime.now(timezone.utc).year]
        min_year = min(years)
        max_year = max(years)
        years_range_str = f"{min_year}-{max_year}" if min_year != max_year else str(min_year)

        # Robustez amostral transparente
        if total_questions >= 100:
            robustness = "alta"
        elif total_questions >= 30:
            robustness = "moderada"
        else:
            robustness = "limitada"

        # Consulta perfil BancaDNA (se existir) para enriquecer análise de distratores e estilo
        dna_res = await session.execute(
            select(BancaDNAProfile)
            .where(BancaDNAProfile.board_id == board_id)
            .order_by(BancaDNAProfile.sample_questions_count.desc())
        )
        dna_profile = dna_res.scalars().first()

        if total_questions == 0:
            profile_data = {
                "sample_exams_count": total_exams,
                "sample_questions_count": 0,
                "sample_years_range": years_range_str,
                "robustness_level": "limitada",
                "style_summary": (
                    f"Ainda não há questões cadastradas para a banca {board.name}"
                    + (f" na disciplina '{discipline_name}'." if discipline_name else ".")
                    + " Você pode gerar itens calibrados no padrão da banca na aba Treinar."
                ),
                "topic_frequencies": {},
                "cognitive_distribution": {},
                "distractor_analysis": {},
                "temporal_trends": {},
            }
        else:
            topic_counts: Dict[str, int] = defaultdict(int)
            topic_discipline: Dict[str, str] = {}
            topic_recent_counts: Dict[str, int] = defaultdict(int)
            topic_older_counts: Dict[str, int] = defaultdict(int)
            subtopic_counts: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))

            discipline_counts: Dict[str, int] = defaultdict(int)
            cognitive_counts: Dict[str, int] = defaultdict(int)
            reasoning_counts: Dict[str, int] = defaultdict(int)
            style_counts: Dict[str, int] = defaultdict(int)
            difficulty_counts: Dict[int, int] = defaultdict(int)
            modality_counts: Dict[str, int] = defaultdict(int)
            distractor_mech_counts: Dict[str, int] = defaultdict(int)

            normative_count = 0
            calculation_count = 0
            official_count = 0
            ai_count = 0
            difficulty_sum = 0

            split_year = max_year - 1

            for q, eff_disc, eff_topic, eff_subtopic in enriched_rows:
                meta = q.taxonomic_metadata or {}
                statement_text = q.statement or ""
                source_text = q.source_reference or ""

                discipline_counts[eff_disc] += 1
                topic_counts[eff_topic] += 1
                topic_discipline.setdefault(eff_topic, eff_disc)
                subtopic_counts[eff_topic][eff_subtopic] += 1

                # Origem real
                if q.is_ai_generated:
                    ai_count += 1
                else:
                    official_count += 1

                # Dificuldade real
                diff_lvl = int(q.difficulty_level or 3)
                diff_lvl = max(1, min(5, diff_lvl))
                difficulty_counts[diff_lvl] += 1
                difficulty_sum += diff_lvl

                # Modalidade real
                raw_type = q.question_type.value if hasattr(q.question_type, "value") else str(q.question_type)
                mod_label = _MODALITY_LABELS.get(raw_type, raw_type)
                modality_counts[mod_label] += 1

                # Classificação cognitiva / estilo (metadados reais + inferência determinística transparente)
                cog = _clean_text(meta.get("nivel_cognitivo_bloom"))
                reas = _clean_text(meta.get("tipo_raciocinio"))
                style = _clean_text(meta.get("tipo_cobranca"))

                is_normative = bool(meta.get("exigencia_normativa")) or bool(
                    _NORMATIVE_PATTERN.search(statement_text) or _NORMATIVE_PATTERN.search(source_text)
                )
                is_calc = bool(meta.get("presenca_calculo")) or bool(_CALC_PATTERN.search(statement_text))

                if is_normative:
                    normative_count += 1
                if is_calc:
                    calculation_count += 1

                if not style:
                    if is_normative:
                        style = "Literalidade / Legislação"
                    elif len(statement_text) >= 420:
                        style = "Estudo de Caso / Contextualizada"
                    else:
                        style = "Conceitual / Objetiva"

                if not reas:
                    if is_calc:
                        reas = "Raciocínio Quantitativo"
                    elif len(statement_text) >= 420:
                        reas = "Aplicação Prática"
                    elif is_normative:
                        reas = "Interpretação Normativa"
                    else:
                        reas = "Interpretação & Análise"

                if not cog:
                    if diff_lvl >= 4:
                        cog = "Analisar / Avaliar"
                    elif len(statement_text) >= 420:
                        cog = "Aplicar"
                    else:
                        cog = "Compreender"

                cognitive_counts[cog] += 1
                reasoning_counts[reas] += 1
                style_counts[style] += 1

                # Mecanismos de distratores observados nas opções ou distractor_explanations
                for opt in (q.options_json or []):
                    if isinstance(opt, dict) and opt.get("distractor_mechanism"):
                        distractor_mech_counts[str(opt["distractor_mechanism"]).strip()] += 1
                if isinstance(q.distractor_explanations, dict):
                    carac = q.distractor_explanations.get("caracteristica")
                    if carac and isinstance(carac, str):
                        distractor_mech_counts[carac.strip()[:90]] += 1

                q_year = meta.get("ano")
                if not isinstance(q_year, int):
                    q_year = q.created_at.year if q.created_at else max_year
                if q_year >= split_year:
                    topic_recent_counts[eff_topic] += 1
                else:
                    topic_older_counts[eff_topic] += 1

            # Top 15 assuntos ordenados por incidência real
            topic_freqs = {}
            for t_name, count in sorted(topic_counts.items(), key=lambda x: x[1], reverse=True)[:15]:
                pct = round((count / total_questions) * 100, 1)
                rec = topic_recent_counts[t_name]
                old = topic_older_counts[t_name]
                if rec > old and rec >= 2 and old > 0:
                    trend = "alta"
                elif old > rec and old >= 3:
                    trend = "queda"
                else:
                    trend = "estável"

                sub_list = [
                    {"subassunto": s_name, "count": s_count, "pct": round((s_count / count) * 100, 1)}
                    for s_name, s_count in sorted(subtopic_counts[t_name].items(), key=lambda x: x[1], reverse=True)
                    if s_name and s_name != t_name
                ]

                topic_freqs[t_name] = {
                    "count": count,
                    "percentage": pct,
                    "trend": trend,
                    "discipline": topic_discipline.get(t_name, "Geral"),
                    "subtopics": sub_list[:5],
                }

            avg_difficulty = round(difficulty_sum / total_questions, 2)
            sorted_styles = sorted(style_counts.items(), key=lambda x: x[1], reverse=True)
            sorted_reasonings = sorted(reasoning_counts.items(), key=lambda x: x[1], reverse=True)
            sorted_bloom = sorted(cognitive_counts.items(), key=lambda x: x[1], reverse=True)
            sorted_modalities = sorted(modality_counts.items(), key=lambda x: x[1], reverse=True)

            cognitive_dist = {
                "estilos": {k: round((v / total_questions) * 100, 1) for k, v in sorted_styles},
                "raciocinios": {k: round((v / total_questions) * 100, 1) for k, v in sorted_reasonings},
                "cognitivo_bloom": {k: round((v / total_questions) * 100, 1) for k, v in sorted_bloom},
                "dificuldade": {
                    _DIFFICULTY_LABELS[k]: round((difficulty_counts[k] / total_questions) * 100, 1)
                    for k in sorted(difficulty_counts.keys())
                },
                "dificuldade_media": avg_difficulty,
                "modalidades": {k: round((v / total_questions) * 100, 1) for k, v in sorted_modalities},
                "disciplinas": {
                    k: {"count": v, "percentage": round((v / total_questions) * 100, 1)}
                    for k, v in sorted(discipline_counts.items(), key=lambda x: x[1], reverse=True)[:10]
                },
                "origem": {
                    "oficiais": official_count,
                    "calibradas_ia": ai_count,
                },
                "exigencia_normativa_pct": round((normative_count / total_questions) * 100, 1),
                "presenca_calculo_pct": round((calculation_count / total_questions) * 100, 1),
            }

            # Análise real de distratores (BancaDNA + padrões observados nas questões)
            top_distractors: Dict[str, float] = {}
            if dna_profile and isinstance(dna_profile.distractor_mechanisms_frequency, dict):
                for k, v in dna_profile.distractor_mechanisms_frequency.items():
                    if isinstance(v, (int, float)):
                        top_distractors[str(k)] = round(float(v), 1)
            if not top_distractors and distractor_mech_counts:
                total_dm = sum(distractor_mech_counts.values())
                for k, v in sorted(distractor_mech_counts.items(), key=lambda x: x[1], reverse=True)[:5]:
                    top_distractors[k] = round((v / total_dm) * 100, 1)

            if top_distractors:
                top_dm_names = ", ".join(list(top_distractors.keys())[:3])
                distractor_summary = (
                    f"Os mecanismos de distração mais recorrentes na amostra da {board.name} envolvem: {top_dm_names}."
                )
            elif cognitive_dist["exigencia_normativa_pct"] >= 45:
                distractor_summary = (
                    f"Alta incidência normativa ({cognitive_dist['exigencia_normativa_pct']}%): atenção redobrada à troca de prazos, exceções legais e competências literais."
                )
            else:
                distractor_summary = (
                    f"Na amostra da {board.name} ({total_questions} questões), predominam alternativas que exploram troca conceitual sutil e restrições/generalizações indevidas."
                )

            predominant_style = sorted_styles[0][0] if sorted_styles else "Equilibrado"
            predominant_style_pct = cognitive_dist["estilos"].get(predominant_style, 0)
            predominant_mod = sorted_modalities[0][0] if sorted_modalities else "Múltipla Escolha"

            def _short_label(raw: str, max_len: int = 58) -> str:
                cleaned = re.sub(r"^[a-z0-9]{1,2}\.\s*", "", raw.strip(), flags=re.IGNORECASE)
                first_part = cleaned.split(".")[0].strip() if "." in cleaned[:max_len + 15] else cleaned
                if len(first_part) > max_len:
                    return first_part[: max_len - 1].rstrip(" ,;:") + "…"
                return first_part

            top_topics_str = ", ".join(
                [f"{_short_label(k)} ({v['percentage']}%)" for k, v in list(topic_freqs.items())[:3]]
            )

            # Diretrizes táticas 100% dinâmicas derivadas da amostra real (concisas e legíveis)
            directives: List[str] = [
                f"Formato predominante: {predominant_mod} com estilo {predominant_style.lower()} ({predominant_style_pct}%) e dificuldade média {avg_difficulty}/5.",
            ]
            if top_topics_str:
                directives.append(f"Temas de maior incidência: {top_topics_str}.")
            if cognitive_dist["exigencia_normativa_pct"] >= 35:
                directives.append(
                    f"Alta carga normativa ({cognitive_dist['exigencia_normativa_pct']}%): combine questões com leitura dirigida no Vade Mecum."
                )
            else:
                directives.append(
                    f"Raciocínio dominante: {sorted_reasonings[0][0]} ({cognitive_dist['raciocinios'][sorted_reasonings[0][0]]}%). Pratique justificando cada alternativa eliminada."
                )

            summary_text = (
                f"Análise de {total_questions} questões ({official_count} oficiais e {ai_count} calibradas, período {years_range_str}). "
                f"A {board.name} cobra predominantemente em formato {predominant_mod.lower()}, com foco em {predominant_style.lower()} ({predominant_style_pct}%) "
                f"e dificuldade média {avg_difficulty}/5."
            )

            profile_data = {
                "sample_exams_count": total_exams,
                "sample_questions_count": total_questions,
                "sample_years_range": years_range_str,
                "robustness_level": robustness,
                "style_summary": summary_text,
                "topic_frequencies": topic_freqs,
                "cognitive_distribution": cognitive_dist,
                "distractor_analysis": {
                    "caracteristicas_observadas": distractor_summary,
                    "mecanismos_frequentes": top_distractors,
                    "diretrizes_rapidas": directives,
                },
                "temporal_trends": {
                    "split_year": split_year,
                    "top_growing_topics": [t for t, data in topic_freqs.items() if data["trend"] == "alta"][:4],
                },
            }

        # Salva ou atualiza o perfil persistente
        prof_stmt = select(BoardIntelligenceProfile).where(
            BoardIntelligenceProfile.board_id == board_id,
            BoardIntelligenceProfile.discipline_name == discipline_name,
        )
        existing_prof = (await session.execute(prof_stmt)).scalar_one_or_none()

        if existing_prof:
            for k, val in profile_data.items():
                setattr(existing_prof, k, val)
            existing_prof.calculated_at = datetime.now(timezone.utc)
            profile_obj = existing_prof
        else:
            profile_obj = BoardIntelligenceProfile(
                board_id=board_id,
                discipline_name=discipline_name,
                **profile_data,
            )
            session.add(profile_obj)

        await session.commit()
        await session.refresh(profile_obj)
        logger.info(
            f"[BoardStatisticalEngine] Perfil calculado para {board.name} "
            f"(disc={discipline_name or 'Todas'}, n={total_questions}, rob={robustness})."
        )
        return profile_obj


board_statistical_engine = BoardStatisticalEngineService()
