"""Study Guide Generator Service

Gera o Guia de Estudo Estruturado com IA para Sessões de Estudo do Moy IA,
seguindo o template pedagógico para concursos públicos personalizado por banca e cargo:
1. Visão geral do tópico
2. Pontos essenciais (Conceito, Regra, Fundamento, Exemplo, Como cai + prioridade)
3. Quadro comparativo (tabela estruturada com exceções/limites)
4. Como será cobrado no seu concurso (Pegadinhas clássicas + padrão da banca)
5. Pontos-chave para fixação + Callouts "Não confunda..."
6. Aprofundamento e prática (com prompts sugeridos para o Tutor IA)
7. 7 ações práticas concretas
"""

import json
import logging
import re
from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document import Document, DocumentChunk
from app.services.ollama_client import ollama_service
from app.services.summary_generator import SummaryGeneratorService

logger = logging.getLogger(__name__)


def normalize_topic_key(topic_title: str, discipline_name: str = "") -> str:
    raw = f"{discipline_name.strip().lower()}::{topic_title.strip().lower()}"
    cleaned = re.sub(r"\s+", " ", raw)
    return cleaned[:250]


class StudyGuideGeneratorService:
    async def _collect_rip_evidence(
        self,
        db: AsyncSession,
        user_id: UUID,
        topic_title: str,
        discipline_name: str = "",
        exam_id: Optional[UUID] = None,
        discipline_id: Optional[UUID] = None,
        official_evidence_excerpt: Optional[str] = None,
        official_source_title: Optional[str] = None,
        official_source_page: Optional[int] = None,
    ):
        """MOY-RIP-001: níveis 1→4 de evidência para o Guia de Estudo."""
        from app.services.pedagogical_retrieval import pedagogical_retrieval

        official_topic = None
        if official_evidence_excerpt:
            official_topic = {
                "title": topic_title,
                "evidence_excerpt": official_evidence_excerpt,
                "evidence_document_title": official_source_title,
                "evidence_page": official_source_page,
            }
        return await pedagogical_retrieval.collect_study_evidence(
            db,
            user_id=user_id,
            topic_title=topic_title,
            discipline_name=discipline_name or None,
            exam_id=exam_id,
            discipline_id=discipline_id,
            official_topic=official_topic,
        )

    @staticmethod
    def _evidence_to_snippets(rip_result) -> List[str]:
        snippets: List[str] = []
        for ev in (rip_result.evidence or [])[:8]:
            text = (ev.text or "").strip()
            if len(text) < 40:
                continue
            label = ev.source.provider or ev.source.source_type
            page = f" — pág. {ev.page}" if ev.page else ""
            snippets.append(f"[{ev.title}{page} | {label}]\n{text[:900]}")
        return snippets

    async def _fetch_rag_context(
        self,
        db: AsyncSession,
        user_id: UUID,
        topic_title: str,
        discipline_id: Optional[UUID] = None,
        official_evidence_excerpt: Optional[str] = None,
        official_source_title: Optional[str] = None,
        official_source_page: Optional[int] = None,
        discipline_name: str = "",
        exam_id: Optional[UUID] = None,
    ) -> List[str]:
        rip = await self._collect_rip_evidence(
            db, user_id, topic_title, discipline_name, exam_id, discipline_id,
            official_evidence_excerpt, official_source_title, official_source_page,
        )
        snippets = self._evidence_to_snippets(rip)
        if snippets:
            return snippets
        # Fallback legado restrito ao acervo privado do próprio aluno.
        from app.services.content_access import private_document
        stmt = (
            select(DocumentChunk, Document.title)
            .join(Document, DocumentChunk.document_id == Document.id)
            .where(private_document(user_id), Document.exam_id.is_(None), Document.official_notice_id.is_(None))
            .where(~Document.title.ilike("%Edital Completo%"))
        )
        if discipline_id:
            stmt = stmt.where(Document.discipline_id == discipline_id)

        words = [w for w in re.findall(r"\w+", topic_title.lower()) if len(w) > 3]
        if words:
            stmt = stmt.where(
                or_(*[DocumentChunk.text_content.ilike(f"%{w}%") for w in words[:5]])
            )

        rows = (await db.execute(stmt.limit(12))).all()
        snippets: List[str] = []
        for chunk, doc_title in rows[:6]:
            cleaned = SummaryGeneratorService._clean_chunk_text(chunk.text_content)
            if len(cleaned) > 60:
                snippets.append(f"[{doc_title} - Pág. {chunk.page_number}]\n{cleaned[:750]}")
        return snippets

    async def generate_guide(
        self,
        db: AsyncSession,
        user_id: UUID,
        topic_title: str,
        discipline_name: str,
        board_name: str = "Banca Organizadora",
        exam_title: str = "Concurso Público",
        position_title: Optional[str] = None,
        discipline_id: Optional[UUID] = None,
        official_evidence_excerpt: Optional[str] = None,
        official_source_title: Optional[str] = None,
        official_source_page: Optional[int] = None,
        exam_id: Optional[UUID] = None,
    ) -> Dict[str, Any]:
        rip = await self._collect_rip_evidence(
            db, user_id, topic_title, discipline_name, exam_id, discipline_id,
            official_evidence_excerpt, official_source_title, official_source_page,
        )
        snippets = self._evidence_to_snippets(rip)
        context_block = (
            "\n\n".join(snippets)
            if snippets
            else f"Conteúdo programático oficial do concurso {exam_title} ({board_name}) para {discipline_name} — {topic_title}."
        )
        role_hint = f" para o cargo de {position_title}" if position_title else ""

        system_prompt = (
            f"Você é o professor-chefe de concursos públicos do Moy IA, especialista na banca {board_name}. "
            f"Sua tarefa é produzir um Guia de Estudo completo, rigoroso, didático e focado em prova{role_hint}. "
            "Responda EXCLUSIVAMENTE com um objeto JSON válido seguindo exatamente o schema solicitado, "
            "em português do Brasil culto e sem blocos markdown fora do JSON."
        )

        user_prompt = f"""Crie um Guia de Estudo completo sobre:
- CONCURSO: {exam_title}
- BANCA: {board_name}
- DISCIPLINA: {discipline_name}
- TÓPICO: {topic_title}
{f"- CARGO: {position_title}" if position_title else ""}

MATERIAL DE REFERÊNCIA DISPONÍVEL:
{context_block[:3200]}

Retorne APENAS um JSON válido com esta estrutura exata:
{{
  "overview_paragraphs": [
    "Parágrafo 1 contextualizando o tópico de forma clara e objetiva.",
    "Parágrafo 2 explicando a relevância do tópico em concursos e na atuação do cargo.",
    "Parágrafo 3 detalhando como a banca {board_name} costuma cobrar este tópico."
  ],
  "essential_points": [
    {{
      "title": "Nome do subconceito ou eixo central",
      "priority": "essencial",
      "concept": "Definição precisa e técnica.",
      "rule": "Regra principal, critérios ou elementos-chave memorizáveis.",
      "foundation": "Fundamento teórico, legal, doutrinário ou autor de referência.",
      "example": "Exemplo concreto e aplicado à prática de prova.",
      "how_tested": "Como a banca {board_name} cobra, troca termos ou formula pegadinhas."
    }}
  ],
  "comparison_table": {{
    "title": "Quadro comparativo dos conceitos centrais",
    "headers": ["Aspecto", "Conceito / Categoria 1", "Conceito / Categoria 2", "Conceito / Categoria 3"],
    "rows": [
      ["Definição central", "...", "...", "..."],
      ["Critério diferenciador", "...", "...", "..."],
      ["Exceção / limite", "...", "...", "..."]
    ]
  }},
  "exam_traps": [
    {{
      "title": "Pegadinha clássica 1",
      "description": "Explicação objetiva do erro mais comum induzido pela banca {board_name}."
    }},
    {{
      "title": "Pegadinha clássica 2",
      "description": "Explicação objetiva de outra armadilha frequente."
    }},
    {{
      "title": "Pegadinha clássica 3",
      "description": "Explicação de inversão de termos ou generalizações indevidas."
    }}
  ],
  "exam_pattern": "Síntese do padrão de enunciados da banca {board_name} para este assunto.",
  "key_takeaways": [
    "Ponto-chave objetivo 1 para fixação rápida.",
    "Ponto-chave objetivo 2.",
    "Ponto-chave objetivo 3.",
    "Ponto-chave objetivo 4."
  ],
  "dont_confuse_callouts": [
    "Não confunda X com Y: explique a diferença decisiva em uma frase clara.",
    "Atenção ao limite/exceção: destaque o detalhe que decide questões difíceis."
  ],
  "practice_guidance": "Orientação objetiva de como consolidar este tópico usando o Tutor IA, Flashcards e Simulado.",
  "suggested_tutor_prompts": [
    "Explique com outro exemplo prático a diferença central em {topic_title}",
    "Quais são as 3 pegadinhas mais comuns da banca {board_name} em {topic_title}?",
    "Faça uma analogia rápida para eu memorizar os pontos essenciais de {topic_title}"
  ],
  "practical_actions": [
    "Releia os pontos marcados como essenciais e grife mentalmente as palavras-chave.",
    "Explique em voz alta, sem consultar o guia, o conceito principal deste tópico.",
    "Revise o quadro comparativo focando na linha de exceções e limites.",
    "Crie flashcards no painel Ferramentas para fixar as definições e regras.",
    "Resolva um simulado de 5 a 10 questões sobre este tópico imediatamente após a leitura.",
    "Use o Tutor IA para tirar qualquer dúvida sobre pegadinhas ou exemplos.",
    "Anote no campo de Anotações os 3 pontos que mais exigiram atenção para sua revisão de 1 dia."
  ]
}}

Inclua de 3 a 5 itens em "essential_points" (alternando priority entre "essencial" e "importante") e exatamente 7 itens em "practical_actions"."""

        try:
            raw = await ollama_service.generate_chat_response(
                user_prompt=user_prompt,
                system_prompt=system_prompt,
                temperature=0.45,
                format_json=True,
                num_ctx=6144,
                num_predict=3600,
                timeout=55.0,
            )
            if raw:
                match = re.search(r"\{[\s\S]*\}", raw)
                if match:
                    parsed = json.loads(match.group(0))
                    return self._attach_rip(
                        self._sanitize_guide(parsed, topic_title, discipline_name, board_name), rip
                    )
        except Exception as err:
            logger.warning(f"[study_guide_generator] Falha na geração IA, usando estrutura fallback: {err}")

        return self._attach_rip(
            self._build_fallback_guide(topic_title, discipline_name, board_name, exam_title, snippets), rip
        )

    @staticmethod
    def _attach_rip(guide: Dict[str, Any], rip) -> Dict[str, Any]:
        """Proveniência explícita MOY-RIP-001 sem apresentar IA como fonte oficial."""
        grounded = bool(rip.evidence)
        guide["rip_provenance"] = {
            "policy": "MOY-RIP-001",
            "strategy": rip.strategy,
            "scenario": rip.scenario,
            "sources_used": list(rip.sources_used),
            "sources": list(rip.provenance),
            "warnings": list(rip.warnings),
            "grounded": grounded,
            "content_origin": "conteudo_fonte_oficial" if grounded else "conteudo_interpretativo",
        }
        return guide

    def _sanitize_guide(
        self,
        data: Dict[str, Any],
        topic_title: str,
        discipline_name: str,
        board_name: str,
    ) -> Dict[str, Any]:
        overview = [str(p).strip() for p in (data.get("overview_paragraphs") or []) if str(p).strip()]
        if not overview:
            overview = [
                f"O tópico {topic_title} integra a disciplina de {discipline_name} e constitui um eixo fundamental para provas organizadas pela banca {board_name}."
            ]

        essential_points = []
        for idx, pt in enumerate(data.get("essential_points") or []):
            if not isinstance(pt, dict):
                continue
            prio = str(pt.get("priority", "essencial")).strip().lower()
            if prio not in ("essencial", "importante"):
                prio = "essencial" if idx < 2 else "importante"
            essential_points.append({
                "title": str(pt.get("title") or f"Eixo {idx + 1}").strip(),
                "priority": prio,
                "concept": str(pt.get("concept") or "").strip(),
                "rule": str(pt.get("rule") or "").strip(),
                "foundation": str(pt.get("foundation") or "").strip(),
                "example": str(pt.get("example") or "").strip(),
                "how_tested": str(pt.get("how_tested") or "").strip(),
            })

        comp = data.get("comparison_table") or {}
        headers = [str(h).strip() for h in (comp.get("headers") or []) if str(h).strip()]
        rows = [
            [str(cell).strip() for cell in r]
            for r in (comp.get("rows") or [])
            if isinstance(r, list) and len(r) > 0
        ]

        traps = []
        for t in data.get("exam_traps") or []:
            if isinstance(t, dict):
                traps.append({
                    "title": str(t.get("title") or "Pegadinha clássica").strip(),
                    "description": str(t.get("description") or "").strip(),
                })
            elif isinstance(t, str) and t.strip():
                traps.append({"title": "Pegadinha clássica", "description": t.strip()})

        actions = [str(a).strip() for a in (data.get("practical_actions") or []) if str(a).strip()]
        if len(actions) < 3:
            actions = self._default_actions(topic_title)

        return {
            "overview_paragraphs": overview,
            "essential_points": essential_points,
            "comparison_table": {
                "title": str(comp.get("title") or f"Quadro comparativo — {topic_title}").strip(),
                "headers": headers,
                "rows": rows,
            },
            "exam_traps": traps,
            "exam_pattern": str(
                data.get("exam_pattern")
                or f"A banca {board_name} costuma cobrar {topic_title} explorando distinções conceituais precisas, literalidade e aplicação em situações-problema."
            ).strip(),
            "key_takeaways": [str(k).strip() for k in (data.get("key_takeaways") or []) if str(k).strip()],
            "dont_confuse_callouts": [
                str(c).strip() for c in (data.get("dont_confuse_callouts") or []) if str(c).strip()
            ],
            "practice_guidance": str(
                data.get("practice_guidance")
                or "Após concluir a leitura estruturada, consolide a retenção gerando Flashcards FSRS e resolvendo um Simulado focado neste tópico no painel Ferramentas."
            ).strip(),
            "suggested_tutor_prompts": [
                str(p).strip() for p in (data.get("suggested_tutor_prompts") or []) if str(p).strip()
            ][:4],
            "practical_actions": actions[:7],
        }

    def _default_actions(self, topic_title: str) -> List[str]:
        return [
            f"Releia os pontos marcados como essenciais de {topic_title} identificando os termos-chave.",
            "Feche o guia por 60 segundos e explique o conceito central com suas próprias palavras.",
            "Analise o quadro comparativo dando atenção especial às exceções e limites.",
            "Registre no bloco de Anotações os 2 ou 3 detalhes mais fáceis de confundir na prova.",
            "Clique em Criar Flashcards no painel Ferramentas para ativar a revisão espaçada.",
            "Clique em Iniciar Simulado e resolva de 5 a 10 questões sobre este tópico.",
            "Use o Tutor IA para esclarecer qualquer dúvida antes de marcar o tópico como estudado.",
        ]

    def _build_fallback_guide(
        self,
        topic_title: str,
        discipline_name: str,
        board_name: str,
        exam_title: str,
        snippets: List[str],
    ) -> Dict[str, Any]:
        snippet_preview = snippets[0][:380] if snippets else ""
        return {
            "overview_paragraphs": [
                f"O tópico \"{topic_title}\" pertence à disciplina de {discipline_name} no plano do concurso {exam_title}.",
                "Dominar sua estrutura conceitual, regras e exceções é determinante para resolver questões objetivas com segurança.",
                f"Na abordagem da banca {board_name}, atenção especial deve ser dada à precisão terminológica, às distinções entre institutos próximos e à aplicação prática em casos concretos.",
            ],
            "essential_points": [
                {
                    "title": f"Fundamentos de {topic_title}",
                    "priority": "essencial",
                    "concept": snippet_preview or f"Núcleo teórico e normativo que define {topic_title} dentro de {discipline_name}.",
                    "rule": "Identifique o critério definidor, os requisitos obrigatórios e as hipóteses de aplicação.",
                    "foundation": f"Referencial programático oficial de {discipline_name} para {exam_title}.",
                    "example": f"Situação-problema em prova exigindo a aplicação direta de {topic_title}.",
                    "how_tested": f"A banca {board_name} costuma trocar palavras-chave determinantes ou inverter exceções.",
                },
                {
                    "title": "Regras, Exceções e Limites",
                    "priority": "importante",
                    "concept": "Delimitação entre regra geral e exceções expressamente previstas.",
                    "rule": "Desconfie de termos absolutos ('sempre', 'nunca', 'exclusivamente') sem respaldo expresso.",
                    "foundation": "Doutrina dominante e literalidade da fonte normativa/bibliográfica.",
                    "example": "Questão com assertivas I, II e III misturando regra geral com exceção.",
                    "how_tested": "Combinação de assertivas corretas com um único termo invertido para induzir erro.",
                },
            ],
            "comparison_table": {
                "title": f"Mapa Rápido — {topic_title}",
                "headers": ["Dimensão", "Regra Geral", "Ponto de Atenção / Exceção"],
                "rows": [
                    ["Conceito", f"Definição técnica de {topic_title}", "Não confundir com senso comum"],
                    ["Aplicação", "Hipóteses previstas na norma/teoria", "Verificar requisitos cumulativos"],
                    ["Exceção / limite", "Restrições expressas", "Alvo favorito de pegadinhas"],
                ],
            },
            "exam_traps": [
                {
                    "title": "Troca de termos-chave",
                    "description": f"A banca {board_name} frequentemente substitui palavras determinantes para invalidar a alternativa.",
                },
                {
                    "title": "Generalização indevida",
                    "description": "Transformar uma regra que admite exceções em afirmação absoluta.",
                },
            ],
            "exam_pattern": f"Enunciados objetivos ou com assertivas numeradas exigindo domínio preciso de {topic_title}.",
            "key_takeaways": [
                f"Fixe o conceito central e os elementos definidores de {topic_title}.",
                "Separe claramente regra geral das exceções.",
                "Pratique imediatamente com questões comentadas no estilo da banca.",
            ],
            "dont_confuse_callouts": [
                "Não confunda regra geral com hipótese excepcional: leia cada comando ('CORRETA', 'INCORRETA', 'EXCETO') com atenção redobrada.",
            ],
            "practice_guidance": "Use o Tutor IA ao lado para aprofundar dúvidas específicas e gere Flashcards e um Simulado rápido no painel Ferramentas.",
            "suggested_tutor_prompts": [
                f"Explique os pontos mais cobrados de {topic_title} para a banca {board_name}",
                f"Dê um exemplo prático de questão sobre {topic_title}",
            ],
            "practical_actions": self._default_actions(topic_title),
        }


study_guide_generator = StudyGuideGeneratorService()
