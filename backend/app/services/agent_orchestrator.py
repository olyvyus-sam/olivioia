"""Agent Orchestrator Service

Bancada Operacional Multi-Agentes conectada ao Banco de Dados (PostgreSQL + Qdrant),
ao Motor Híbrido Google Gemini Flash (~1s-2s) e ao servidor Model Context Protocol (MCP).
"""
from dataclasses import dataclass
from datetime import date, timedelta
import logging
import re
import uuid
from typing import Any, Dict, List, Optional

from sqlalchemy import or_, select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.content_access import private_document
from app.services import content_access as access
from app.models.adaptive import Flashcard, FlashcardStateEnum, StudyPlan, StudyPlanItem
from app.models.document import Document, DocumentChunk
from app.models.exam import Discipline, Exam, Topic, ExamBoard
from app.models.question import Question, QuestionTypeEnum
from app.models.summary import StudySummary, SummaryTypeEnum
from app.services.mcp_client import mcp_client
from app.services.ollama_client import ollama_service
from app.services.qdrant_client import qdrant_service
from app.services.question_generator import QuestionGeneratorService
from app.services.summary_generator import SummaryGeneratorService, summary_generator

logger = logging.getLogger(__name__)


@dataclass
class AgentMetadata:
    id: str
    name: str
    role: str
    system_prompt: str
    tools: List[str]


AGENTS_CATALOG: Dict[str, AgentMetadata] = {
    "coach": AgentMetadata(
        id="coach",
        name="Orientador Pedagógico",
        role="Estratégia de aprovação, gestão de rotina, cronograma adaptativo e verticalização do edital.",
        system_prompt=(
            "Você é o Agente Orientador Pedagógico especializado em concursos públicos brasileiros de alta concorrência. "
            "Seu papel é diagnosticar o ritmo de estudo do aluno, indicar prioridades com base nas disciplinas reais do edital, "
            "agendar blocos de estudo no cronograma e orientar o concurseiro de forma técnica, objetiva e disciplinada."
        ),
        tools=["schedule_study_task", "inspect_active_study_plan", "retrieve_user_materials", "audit_agent_action"],
    ),
    "examiner": AgentMetadata(
        id="examiner",
        name="Examinador de Bancas",
        role="Criação de questões inéditas interativas (Legalle, Cebraspe, FGV, FCC) salvas no banco e flashcards FSRS.",
        system_prompt=(
            "Você é o Agente Examinador de Bancas. Você pensa exatamente como as bancas examinadoras (Legalle Concursos, Cebraspe, FGV, FCC). "
            "Seu foco é elaborar questões inéditas baseadas no material do aluno, apontar pegadinhas clássicas, "
            "formular assertivas comentadas e extrair flashcards de memorização."
        ),
        tools=["generate_calibrated_questions", "generate_flashcards_tool", "retrieve_user_materials", "audit_agent_action"],
    ),
    "scholar": AgentMetadata(
        id="scholar",
        name="Redator & Tutor Teórico/Jurídico",
        role="Fundamentação teórica e legal estrita nas apostilas do aluno (Sociologia, Legislação, Português) com criação de resumos.",
        system_prompt=(
            "Você é o Agente Redator & Tutor Teórico e Jurídico. Você redige explicações pedagógicas e resumos com rigor técnico absoluto, "
            "ancorado estritamente nas apostilas e leis do acervo do estudante, citando documento e página."
        ),
        tools=["retrieve_user_materials", "create_study_summary", "audit_agent_action"],
    ),
}


class AgentOrchestratorService:
    def list_available_agents(self) -> List[Dict[str, Any]]:
        return [
            {
                "id": a.id,
                "name": a.name,
                "role": a.role,
                "tools": a.tools,
            }
            for a in AGENTS_CATALOG.values()
        ]

    def _select_agent(
        self,
        user_query: str,
        preferred_agent: Optional[str] = None,
        action_mode: Optional[str] = None,
    ) -> AgentMetadata:
        if action_mode == "schedule_blocks":
            return AGENTS_CATALOG["coach"]
        if action_mode in ("generate_questions", "generate_flashcards"):
            return AGENTS_CATALOG["examiner"]
        if action_mode == "explain_and_summarize":
            return AGENTS_CATALOG["scholar"]

        if preferred_agent and preferred_agent in AGENTS_CATALOG:
            return AGENTS_CATALOG[preferred_agent]

        q_lower = user_query.lower()
        if any(
            w in q_lower
            for w in ["cronograma", "rotina", "tempo", "planejar", "horas", "organizar", "agendar", "agende", "meta", "plano"]
        ):
            return AGENTS_CATALOG["coach"]
        if any(
            w in q_lower
            for w in ["questão", "questao", "questões", "questoes", "banca", "cebraspe", "fgv", "legalle", "pegadinha", "simulado", "flashcard"]
        ):
            return AGENTS_CATALOG["examiner"]
        return AGENTS_CATALOG["scholar"]

    async def _retrieve_chunks_from_db(
        self,
        db: Optional[AsyncSession],
        user_uuid: Optional[uuid.UUID],
        query: str,
        discipline_name: Optional[str] = None,
        limit: int = 5,
    ) -> List[Dict[str, Any]]:
        results: List[Dict[str, Any]] = []
        seen = set()

        preferred_doc_filter = None
        if discipline_name:
            d_low = discipline_name.lower()
            if "sociologia" in d_low:
                preferred_doc_filter = "Sociologia"
            elif "legisla" in d_low:
                preferred_doc_filter = "Legislação"
            elif "portugu" in d_low:
                preferred_doc_filter = "Português"

        if db and user_uuid:
            stop_words = {
                "como", "para", "sobre", "qual", "quais", "fale", "explique", "gere",
                "criar", "crie", "uma", "uns", "umas", "dos", "das", "nos", "nas",
                "pelo", "pela", "banca", "questão", "questao", "resumo", "cronograma",
                "agende", "agendar", "flashcard", "flashcards", "estudar", "estudo",
                "conhecimentos", "específicos", "professor", "nível", "superior",
                "federal", "2006", "11340", "geral",
            }
            words = [
                w
                for w in re.findall(r"\w+", query.lower())
                if len(w) > 3 and w not in stop_words
            ]
            q_low = query.lower()

            # Termos prioritários de alta especificidade
            exact_terms = []
            if "maria da penha" in q_low or "11.340" in q_low:
                exact_terms.extend(["11.340", "maria da penha", "violência doméstica"])
            elif "14.498" in q_low or "liberato" in q_low:
                exact_terms.extend(["14.498", "liberato salzano"])
            elif "ldb" in q_low or "9.394" in q_low:
                exact_terms.extend(["9.394", "diretrizes e bases"])
            elif "eca" in q_low or "8.069" in q_low:
                exact_terms.extend(["8.069", "criança e do adolescente"])
            elif "13.146" in q_low or "pcd" in q_low or "deficiência" in q_low:
                exact_terms.extend(["13.146", "pessoa com deficiência"])
            elif "lgpd" in q_low or "13.709" in q_low:
                exact_terms.extend(["13.709", "dados pessoais"])

            if any(w in q_low for w in ["sociólogo", "sociologo", "clássico", "classico", "teorias sociológicas"]):
                words.extend(["durkheim", "marx", "weber", "comte", "saint-simon"])
            if any(w in q_low for w in ["fundamentos", "surgimento da sociologia"]):
                words.extend(["surgimento", "comte", "saint-simon", "revoluções", "iluminismo"])
            if any(w in q_low for w in ["antropologia", "cultura", "ideologia"]):
                words.extend(["cultura", "etnocentrismo", "relativismo", "ideologia", "antropologia"])

            # 1. Se há termos exatos de alta especificidade, busca prioritária com eles
            if exact_terms:
                exact_conds = [DocumentChunk.text_content.ilike(f"%{t}%") for t in exact_terms]
                stmt_exact = (
                    select(DocumentChunk, Document.title)
                    .join(Document, DocumentChunk.document_id == Document.id)
                    .where(private_document(user_uuid), Document.exam_id.is_(None), Document.official_notice_id.is_(None))
                    .where(or_(*exact_conds))
                    .where(~Document.title.ilike("%Edital Completo%"))
                )
                if preferred_doc_filter:
                    stmt_exact = stmt_exact.where(Document.title.ilike(f"%{preferred_doc_filter}%"))
                stmt_exact = stmt_exact.order_by(DocumentChunk.page_number.asc()).limit(limit * 2)
                rows_exact = (await db.execute(stmt_exact)).all()
                for chunk_obj, doc_title in rows_exact:
                    if "Sumário" in chunk_obj.text_content and chunk_obj.page_number <= 3:
                        continue
                    key = (doc_title, chunk_obj.page_number)
                    if key not in seen:
                        seen.add(key)
                        results.append(
                            {
                                "title": doc_title,
                                "page": chunk_obj.page_number,
                                "text": SummaryGeneratorService._clean_chunk_text(
                                    chunk_obj.text_content
                                ),
                            }
                        )

            # 2. Complementa com busca por palavras-chave se ainda não atingiu o limite
            if len(results) < limit and words:
                conds = [DocumentChunk.text_content.ilike(f"%{w}%") for w in words[:8]]
                stmt = (
                    select(DocumentChunk, Document.title)
                    .join(Document, DocumentChunk.document_id == Document.id)
                    .where(private_document(user_uuid), Document.exam_id.is_(None), Document.official_notice_id.is_(None))
                    .where(or_(*conds))
                    .where(~Document.title.ilike("%Edital Completo%"))
                )
                if preferred_doc_filter:
                    stmt = stmt.where(Document.title.ilike(f"%{preferred_doc_filter}%"))

                stmt = stmt.order_by(DocumentChunk.page_number.asc()).limit(limit * 3)
                rows = (await db.execute(stmt)).all()
                for chunk_obj, doc_title in rows:
                    if "Sumário" in chunk_obj.text_content and chunk_obj.page_number <= 3:
                        continue
                    key = (doc_title, chunk_obj.page_number)
                    if key not in seen:
                        seen.add(key)
                        results.append(
                            {
                                "title": doc_title,
                                "page": chunk_obj.page_number,
                                "text": SummaryGeneratorService._clean_chunk_text(
                                    chunk_obj.text_content
                                ),
                            }
                        )

                # Prioriza chunks que contenham termos exatos ou maior número de palavras-chave
                def score_chunk(item: Dict[str, Any]) -> int:
                    txt = item["text"].lower()
                    score = sum(10 for t in exact_terms if t.lower() in txt)
                    score += sum(1 for w in words if w in txt)
                    return score

                results.sort(key=score_chunk, reverse=True)

        if len(results) < 2:
            try:
                q_vec = await ollama_service.get_embedding(query)
                v_hits = await qdrant_service.search_similar_chunks(
                    query_vector=q_vec,
                    limit=limit,
                    filter_user_id=str(user_uuid) if user_uuid else None,
                )
                for h in v_hits:
                    p = h.get("payload", {})
                    title = p.get("document_title", "Material de Estudo")
                    page = p.get("page_number", 1)
                    text = p.get("text_content", "")
                    if ("Sumário" in text and page <= 3) or "Edital Completo" in title:
                        continue
                    key = (title, page)
                    if key not in seen and text:
                        seen.add(key)
                        results.append(
                            {
                                "title": title,
                                "page": page,
                                "text": SummaryGeneratorService._clean_chunk_text(text),
                            }
                        )
            except Exception as e:
                logger.warning(f"Erro Qdrant nos agentes: {e}")

        return results[:limit]

    async def execute_task(
        self,
        query: str,
        preferred_agent: Optional[str] = None,
        context: Optional[str] = None,
        user_id: str = "concurseiro",
        db: Optional[AsyncSession] = None,
        discipline_id: Optional[uuid.UUID] = None,
        topic_id: Optional[uuid.UUID] = None,
        action_mode: Optional[str] = None,
        exam_id: Optional[uuid.UUID] = None,
        official_topic: Optional[Dict[str, Any]] = None,
        position_id: Optional[uuid.UUID] = None,
        notice_id: Optional[uuid.UUID] = None,
        ssot_snapshot_id: Optional[uuid.UUID] = None,
        ssot_snapshot: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        agent = self._select_agent(query, preferred_agent, action_mode)
        tool_calls_executed: List[Dict[str, Any]] = []
        action_notes: List[str] = []
        created_artifacts: Dict[str, Any] = {
            "questions": [],
            "flashcards": [],
            "summary": None,
            "scheduled_items": [],
        }

        user_uuid: Optional[uuid.UUID] = None
        try:
            user_uuid = uuid.UUID(str(user_id))
        except Exception:
            user_uuid = None

        disc_obj: Optional[Discipline] = None
        topic_obj: Optional[Topic] = None
        active_exam: Optional[Exam] = None

        if db:
            if exam_id is not None:
                exam_query = select(Exam).options(selectinload(Exam.board)).where(Exam.id == exam_id)
                exam_res = await db.execute(exam_query)
                active_exam = exam_res.scalar_one_or_none()
            if discipline_id:
                disc_obj = (
                    await db.execute(select(Discipline).where(Discipline.id == discipline_id))
                ).scalar_one_or_none()
            if topic_id:
                topic_obj = (
                    await db.execute(select(Topic).where(Topic.id == topic_id))
                ).scalar_one_or_none()

        effective_topic_title = topic_obj.title if topic_obj else query
        effective_disc_name = disc_obj.name if disc_obj else "Conhecimentos Específicos: Professor de Sociologia"

        # 1. Busca Híbrida nas Apostilas Reais (Embeddings BGE-M3 Local + PostgreSQL)
        if official_topic is not None:
            from app.services.document_security import wrap_untrusted_document_block

            chunks = [{
                "title": official_topic["evidence_document_title"],
                "page": official_topic["evidence_page"],
                "text": wrap_untrusted_document_block(official_topic["evidence_excerpt"]),
            }]
        else:
            chunks = await self._retrieve_chunks_from_db(
                db=db,
                user_uuid=user_uuid,
                query=effective_topic_title,
                discipline_name=effective_disc_name,
                limit=10,
            )
        tool_calls_executed.append(
            {
                "tool": "retrieve_user_materials",
                "args": {
                    "topic": effective_topic_title[:90],
                    "discipline": effective_disc_name,
                },
                "result": {
                    "chunks_found": len(chunks),
                    "sources": [{"document": c["title"], "page": c["page"]} for c in chunks],
                },
            }
        )

        q_lower = query.lower()
        resolved_mode = action_mode
        if not resolved_mode:
            if agent.id == "coach" or any(w in q_lower for w in ["agende", "agendar", "cronograma", "bloco"]):
                resolved_mode = "schedule_blocks"
            elif any(w in q_lower for w in ["flashcard", "flashcards", "cartão", "memorizar"]):
                resolved_mode = "generate_flashcards"
            elif agent.id == "examiner" or any(w in q_lower for w in ["questão", "questao", "questões", "legalle", "bateria", "simulado"]):
                resolved_mode = "generate_questions"
            else:
                resolved_mode = "explain_and_summarize"

        if db and user_uuid:
            # MODO A: GERAR 10 QUESTÕES INÉDITAS INTERATIVAS E SALVAR NO BANCO
            if resolved_mode == "generate_questions":
                from app.services.question_generator import QuestionGenerationInvalid
                official_mode = active_exam is not None or ssot_snapshot_id is not None
                if official_mode and (official_topic is None or ssot_snapshot is None):
                    raise QuestionGenerationInvalid("A geração oficial exige tópico e snapshot SSOT validados.")
                # Constrói contexto a partir dos chunks reais encontrados
                chunk_texts = [c.get("text", "") for c in chunks if c.get("text")]
                board_to_use = "Não informada" if official_topic is not None else "LEGALLE CONCURSOS"
                if active_exam and active_exam.board_id:
                    b_row = (await db.execute(select(ExamBoard.name).where(ExamBoard.id == active_exam.board_id))).scalar_one_or_none()
                    if b_row:
                        board_to_use = b_row

                # Geração 100% dinâmica via LLM, agnóstica a matérias atuais ou futuras
                raw_calibrated_questions = await QuestionGeneratorService.generate_calibrated_batch_dynamic(
                    topic_title=effective_topic_title,
                    discipline_name=effective_disc_name,
                    board_name=board_to_use,
                    chunks_context=chunk_texts,
                    quantity=10,
                    difficulty_level=3,
                    official_context=official_mode,
                )

                validated_candidates = []
                if official_mode:
                    from app.services.evidence_validation import (
                        OfficialQuestionValidationStatus,
                        raise_for_question_validation_result,
                        validate_official_generated_question,
                    )
                    for candidate in raw_calibrated_questions:
                        if not isinstance(candidate, dict):
                            continue
                        validation = await validate_official_generated_question(
                            db, ssot_snapshot, official_topic, candidate,
                        )
                        if validation.status == OfficialQuestionValidationStatus.VALIDATED:
                            validated_candidates.append(candidate)
                        else:
                            raise_for_question_validation_result(validation)
                else:
                    validated_candidates = [candidate for candidate in raw_calibrated_questions if isinstance(candidate, dict)]
                if official_topic is not None and not validated_candidates:
                    raise QuestionGenerationInvalid("Nenhuma questão do lote passou pela validação oficial.")

                generated_questions_list = []
                new_question_entities = []
                for idx, q_data in enumerate(validated_candidates):
                    q_entity = Question(
                        taxonomic_metadata=access.private_origin(user_uuid),
                        ssot_snapshot_id=ssot_snapshot_id,
                        exam_id=active_exam.id if active_exam else None,
                        discipline_id=disc_obj.id if disc_obj else None,
                        topic_id=topic_obj.id if topic_obj else None,
                        board_id=active_exam.board_id if active_exam else None,
                        question_type=QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
                        difficulty_level=3 + (idx % 3),
                        statement=q_data["statement"],
                        options_json=q_data["options"],
                        correct_option=q_data["correct_option"],
                        justification=q_data["justification"],
                        distractor_explanations=q_data.get("distractor_explanations", {}),
                        source_reference=q_data.get("source_reference", f"{effective_disc_name} — {effective_topic_title}"),
                        cognitive_skill=q_data.get("cognitive_skill", "Interpretação e Rigor Conceitual"),
                        is_ai_generated=True,
                        official_exam_name=f"Inédita ({board_to_use})",
                        review_status="validated" if official_mode else "approved",
                    )
                    new_question_entities.append(q_entity)
                db.add_all(new_question_entities)
                await db.flush()
                generated_questions_list = [
                    {
                        "id": str(q_entity.id),
                        "statement": q_entity.statement,
                        "options": q_entity.options_json,
                        "correct_option": q_entity.correct_option,
                        "justification": q_entity.justification,
                        "source_reference": q_entity.source_reference,
                        "difficulty_level": q_entity.difficulty_level,
                    }
                    for q_entity in new_question_entities
                ]
                await db.commit()
                created_artifacts["questions"] = generated_questions_list
                tool_calls_executed.append(
                    {
                        "tool": "generate_calibrated_questions",
                        "args": {
                            "board": "LEGALLE CONCURSOS",
                            "topic": effective_topic_title[:80],
                            "count": len(generated_questions_list),
                        },
                        "result": {
                            "status": "saved_in_postgresql",
                            "question_ids": [q["id"] for q in generated_questions_list],
                        },
                    }
                )
                action_notes.append(
                    f"**10 Questões Inéditas (Padrão Legalle Concursos)** geradas, salvas no seu banco de `/questoes` e prontas para responder abaixo!"
                )

            # MODO B: GERAR 10 FLASHCARDS FSRS INÉDITOS VIA IA (GEMINI -> OLLAMA) A PARTIR DAS APOSTILAS/EDITAL
            elif resolved_mode == "generate_flashcards":
                created_fcs = []
                source_chunks = chunks if chunks else [{"title": effective_disc_name, "page": 1, "text": effective_topic_title}]
                ai_cards_list = []
                try:
                    ctx_txt = "\n\n".join(
                        f"[{ch['title']} - Pág. {ch['page']}]\n{ch['text'][:700]}"
                        for ch in source_chunks[:6]
                    )
                    fc_sys = (
                        "Você é o especialista em flashcards FSRS para concursos públicos do olivio.com.br. "
                        "Crie flashcards inéditos, com pergunta direta na frente ('front') e resposta técnica concisa no verso ('back'). "
                        "Responda EXCLUSIVAMENTE com JSON válido."
                    )
                    fc_usr = (
                        f"Gere EXATAMENTE 10 flashcards INÉDITOS e distintos sobre:\n"
                        f"- Disciplina: {effective_disc_name}\n"
                        f"- Tópico do Edital: {effective_topic_title}\n\n"
                        f"FONTES:\n{ctx_txt}\n\n"
                        f'Retorne APENAS JSON: {{"flashcards": [{{"front": "...", "back": "...", "source_reference": "..."}}]}}'
                    )
                    raw_ag_fc = await ollama_service.generate_chat_response(
                        user_prompt=fc_usr,
                        system_prompt=fc_sys,
                        temperature=0.75,
                        format_json=True,
                        num_ctx=4096,
                        num_predict=2600,
                        timeout=30.0,
                    )
                    m_fc = re.search(r"\{[\s\S]*\}", raw_ag_fc or "")
                    if m_fc:
                        for c_item in json.loads(m_fc.group(0)).get("flashcards", []):
                            ft = str(c_item.get("front", "")).strip()
                            bt = str(c_item.get("back", "")).strip()
                            ft = re.sub(r"^\s*\[[^\]]+\]\s*", "", ft).strip()
                            bt = re.sub(r"^\s*\[[^\]]+\]\s*", "", bt).strip()
                            sr = str(c_item.get("source_reference", "")).strip() or f"{effective_disc_name} — {effective_topic_title[:60]}"
                            if len(ft) >= 10 and len(bt) >= 12:
                                ai_cards_list.append({"front": ft, "back": bt, "source_reference": sr[:180]})
                except Exception as ag_fc_err:
                    print(f"[AgentOrchestrator] Fallback extrativo para flashcards: {ag_fc_err}")

                if not ai_cards_list:
                    for ch in source_chunks:
                        lines = [l.strip() for l in ch["text"].split("\n") if len(l.strip()) > 25]
                        full_text = " ".join(lines)
                        sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-Ú])", full_text) if len(s.strip()) > 35]
                        for s_idx in range(0, len(sents), 2):
                            block = " ".join(sents[s_idx : s_idx + 2])[:420]
                            if len(block) > 40:
                                short_t = re.sub(r"^[a-z]\.\s*", "", effective_topic_title).split(":")[0][:60]
                                ai_cards_list.append({
                                    "front": f"Em relação a \"{short_t}\", qual a diretriz conceitual correta?",
                                    "back": block,
                                    "source_reference": f"{ch['title']}",
                                })

                for item in ai_cards_list[:10]:
                    new_fc = Flashcard(
                        ssot_snapshot_id=ssot_snapshot_id,
                        artifact_origin="official" if ssot_snapshot_id else "free_generated",
                        user_id=user_uuid,
                        exam_id=active_exam.id if active_exam else None,
                        discipline_id=disc_obj.id if disc_obj else None,
                        topic_id=topic_obj.id if topic_obj else None,
                        front=item["front"],
                        back=item["back"],
                        source_reference=item["source_reference"],
                        difficulty=5.0,
                        stability=1.0,
                        state=FlashcardStateEnum.NEW,
                    )
                    db.add(new_fc)
                    await db.flush()
                    created_fcs.append(
                        {
                            "id": str(new_fc.id),
                            "front": new_fc.front,
                            "back": new_fc.back,
                            "source_reference": new_fc.source_reference,
                        }
                    )
                await db.commit()
                created_artifacts["flashcards"] = created_fcs
                tool_calls_executed.append(
                    {
                        "tool": "generate_flashcards_tool",
                        "args": {"topic": effective_topic_title[:80], "count": len(created_fcs)},
                        "result": {
                            "status": "saved_in_postgresql",
                            "flashcard_ids": [f["id"] for f in created_fcs],
                        },
                    }
                )
                action_notes.append(
                    f"**{len(created_fcs)} Flashcards FSRS** extraídos das suas apostilas e salvos no seu baralho (`/flashcards`)!"
                )

            # MODO C: AGENDAR CICLO COMPLETO NO CRONOGRAMA
            elif resolved_mode == "schedule_blocks":
                plan_stmt = (
                    select(StudyPlan)
                    .where(StudyPlan.user_id == user_uuid, StudyPlan.is_active == True)
                    .order_by(StudyPlan.created_at.desc())
                    .limit(1)
                )
                if exam_id is not None:
                    plan_stmt = plan_stmt.where(
                        StudyPlan.exam_id == exam_id,
                        StudyPlan.position_id == position_id,
                        StudyPlan.notice_id == notice_id,
                        StudyPlan.ssot_snapshot_id == ssot_snapshot_id,
                    )
                active_plan = (await db.execute(plan_stmt)).scalar_one_or_none()
                if active_plan:
                    short_topic = re.sub(r"^[a-z]\.\s*", "", effective_topic_title).split(":")[0][:65]
                    cycle_specs = [
                        ("theory", f"Teoria Fundamentada: {short_topic}", date.today(), 60),
                        ("questions", f"Bateria de questões: {short_topic}", date.today() + timedelta(days=1), 45),
                        ("revision", f"Revisão Ativa FSRS: {short_topic}", date.today() + timedelta(days=3), 30),
                    ]
                    scheduled_out = []
                    for it_type, it_title, it_date, it_mins in cycle_specs:
                        new_item = StudyPlanItem(
                            study_plan_id=active_plan.id,
                            discipline_id=disc_obj.id if disc_obj else None,
                            topic_id=topic_obj.id if topic_obj else None,
                            title=it_title,
                            item_type=it_type,
                            target_date=it_date,
                            allocated_minutes=it_mins,
                            is_completed=False,
                        )
                        db.add(new_item)
                        await db.flush()
                        scheduled_out.append(
                            {
                                "id": str(new_item.id),
                                "title": new_item.title,
                                "item_type": new_item.item_type,
                                "target_date": str(new_item.target_date),
                                "allocated_minutes": new_item.allocated_minutes,
                            }
                        )
                    await db.commit()
                    created_artifacts["scheduled_items"] = scheduled_out
                    tool_calls_executed.append(
                        {
                            "tool": "schedule_study_task",
                            "args": {"study_plan_id": str(active_plan.id), "topic": short_topic},
                            "result": {
                                "status": "saved_in_postgresql",
                                "items_created": len(scheduled_out),
                            },
                        }
                    )
                    action_notes.append(
                        f"**Ciclo Completo de 3 Blocos** (Teoria 60min + Questões 45min + Revisão 30min) agendado no seu `/cronograma`!"
                    )

            # MODO D: EXPLICAR TEORIA COM GEMINI FLASH + SALVAR RESUMO NO ACERVO
            else:
                short_topic = re.sub(r"^[a-z]\.\s*", "", effective_topic_title)[:80]
                res_sum = await summary_generator.generate_summary(
                    db=db,
                    user_id=user_uuid,
                    topic_title=short_topic,
                    summary_type=SummaryTypeEnum.TOPICOS,
                    exam_id=active_exam.id if active_exam else None,
                    discipline_id=disc_obj.id if disc_obj else None,
                    official_topic=official_topic,
                )
                new_sum = StudySummary(
                    ssot_snapshot_id=ssot_snapshot_id,
                    user_id=user_uuid,
                    exam_id=active_exam.id if active_exam else None,
                    discipline_id=disc_obj.id if disc_obj else None,
                    topic_id=topic_obj.id if topic_obj else None,
                    title=res_sum["title"],
                    summary_type=SummaryTypeEnum.TOPICOS,
                    content_markdown=res_sum["content_markdown"],
                    sources_cited_json={"sources": res_sum["sources_cited"]},
                    tags=res_sum["tags"],
                    is_favorite=False,
                )
                db.add(new_sum)
                await db.commit()
                await db.refresh(new_sum)

                created_artifacts["summary"] = {
                    "id": str(new_sum.id),
                    "title": new_sum.title,
                    "sources": res_sum["sources_cited"],
                }
                tool_calls_executed.append(
                    {
                        "tool": "create_study_summary",
                        "args": {"topic": short_topic, "engine": "Gemini Flash + Local RAG"},
                        "result": {
                            "status": "saved_in_postgresql",
                            "summary_id": str(new_sum.id),
                        },
                    }
                )
                action_notes.append(
                    f"Resumo **\"{new_sum.title}\"** sintetizado pelo Gemini Flash sobre suas apostilas e salvo em `/resumos/{new_sum.id}`!"
                )

                notes_banner = "\n".join(f"> ✅ **Ação Executada:** {note}" for note in action_notes)
                return {
                    "agent_id": agent.id,
                    "agent_name": agent.name,
                    "agent_role": agent.role,
                    "query": query,
                    "response": f"{notes_banner}\n\n{res_sum['content_markdown']}",
                    "tool_calls": tool_calls_executed,
                    "tools_count": len(tool_calls_executed),
                    "created_artifacts": created_artifacts,
                }

        # 2b. Ferramentas MCP de fundamentação jurídica e edital (sem efeitos colaterais)
        q_low = query.lower()
        if agent.id == "scholar" or any(
            term in q_low
            for term in ["artigo", "art.", "constituição", "constituicao", "lei ", "código", "codigo", "súmula", "sumula"]
        ):
            law_query = query
            if "37" in query and ("constitui" in q_low or "cf" in q_low):
                law_query = "cf88_art37"
            law_res = await mcp_client.call_tool("get_law_articles", {"law_query": law_query})
            tool_calls_executed.append(
                {"tool": "get_law_articles", "args": {"law_query": law_query}, "result": law_res}
            )
        if any(term in q_low for term in ["edital", "concurso", "tj-sp", "escrevente", "syllabus", "conteúdo programático"]):
            syllabus_res = await mcp_client.call_tool(
                "search_exam_syllabus", {"exam_title": query[:120], "query": query[:120]}
            )
            tool_calls_executed.append(
                {"tool": "search_exam_syllabus", "args": {"exam_title": query[:120]}, "result": syllabus_res}
            )

        # 3. Auditoria MCP
        audit_res = await mcp_client.call_tool(
            "audit_agent_action",
            {
                "agent_name": agent.name,
                "tool_name": resolved_mode or "orchestrator",
                "action_type": "hybrid_gemini_execution",
                "details": f"Topic: '{effective_topic_title[:70]}'",
            },
        )
        tool_calls_executed.append({"tool": "audit_agent_action", "result": audit_res})

        notes_banner = "\n".join(f"> ✅ **Ação Executada:** {note}" for note in action_notes)
        sources_list = ", ".join(f"**{c['title']} (pág. {c['page']})**" for c in chunks[:3]) or "Edital Verticalizado Fundação Liberato"

        if resolved_mode == "generate_questions":
            response_md = (
                f"{notes_banner}\n\n"
                f"### 📝 Bateria Prática Calibrada — Banca Legalle Concursos\n"
                f"- **Disciplina:** {effective_disc_name}\n"
                f"- **Tópico do Edital:** {effective_topic_title}\n"
                f"- **Fontes de Base:** {sources_list}\n\n"
                f"Responda cada questão interativamente nos cartões abaixo para conferir o gabarito comentado e registrar sua tentativa no painel de desempenho:"
            )
        elif resolved_mode == "generate_flashcards":
            response_md = (
                f"{notes_banner}\n\n"
                f"### 🃏 Flashcards FSRS Extraídos das Apostilas\n"
                f"- **Tópico:** {effective_topic_title}\n"
                f"- **Fontes Consultadas:** {sources_list}\n\n"
                f"Os cartões abaixo já foram integrados à sua fila de repetição espaçada. Clique em cada cartão para virar e revisar a resposta:"
            )
        else:
            response_md = (
                f"{notes_banner}\n\n"
                f"### 🗓️ Planejamento de Ciclo Inserido no Cronograma\n"
                f"- **Disciplina:** {effective_disc_name}\n"
                f"- **Tópico Priorizado:** {effective_topic_title}\n"
                f"- **Base Documental para Estudo:** {sources_list}\n\n"
                f"Os 3 blocos do ciclo (Teoria, Questões Legalle e Revisão FSRS) já constam no seu `/cronograma`."
            )

        return {
            "agent_id": agent.id,
            "agent_name": agent.name,
            "agent_role": agent.role,
            "query": query,
            "response": response_md,
            "tool_calls": tool_calls_executed,
            "tools_count": len(tool_calls_executed),
            "created_artifacts": created_artifacts,
        }


agent_orchestrator = AgentOrchestratorService()
