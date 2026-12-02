import json
import logging
from typing import Any, Dict, List, Optional
from app.services.ollama_client import ollama_service

logger = logging.getLogger("board_classifier_gemini")

TAXONOMY_SYSTEM_PROMPT = """Você é um Especialista Sênior em Psicometria e Bancas Examinadoras Brasileiras (FGV, Cebraspe, FCC, VUNESP, AOCP, IBFC).
Sua tarefa é analisar pedagogicamente e psicometricamente a questão de concurso fornecida e retornar EXCLUSIVAMENTE um objeto JSON válido, sem comentários adicionais nem marcação Markdown extra fora do JSON.

O JSON DEVE seguir estritamente o seguinte formato:
{
  "disciplina": "Língua Portuguesa" | "Administração Geral" | "Administração Pública" | "Direito Administrativo" | "Direito Constitucional" | "Raciocínio Lógico" | "Informática" | "Outro",
  "assunto": "Nome do Assunto Principal Padronizado (ex: Interpretação de Texto, Sintaxe, Gestão de Pessoas, Atos Administrativos, etc.)",
  "subassunto": "Subassunto específico detalhado",
  "tipo_raciocinio": "Memorização" | "Interpretação" | "Aplicação Prática" | "Dedução Lógica",
  "tipo_cobranca": "Conceitual" | "Doutrina" | "Jurisprudência" | "Letra da Lei" | "Cálculo" | "Estudo de Caso",
  "nivel_cognitivo_bloom": "Lembrar" | "Compreender" | "Aplicar" | "Analisar" | "Avaliar",
  "complexidade_estimada": 1 a 5 (onde 1=básico e 5=altíssima complexidade),
  "grau_contextualizacao": "Direto" | "Moderado" | "Extenso / Estudo de Caso",
  "exigencia_normativa": true | false,
  "presenca_calculo": true | false,
  "caracteristica_distratores": "Descrição concisa dos erros explorados nas alternativas falsas (ex: inversão de prazos, generalização indevida, extrapolação)",
  "conceito_chave": "Conceito central testado na questão",
  "confianca_classificacao": 0.0 a 1.0 (grau de certeza na identificação da disciplina e assunto)
}
"""


class BoardClassifierGeminiService:
    """
    Classificador Psicométrico Inteligente via Google Gemini API:
    - Interpreta o conteúdo de cada questão oficial ou gerada.
    - Valida o schema JSON de saída.
    - Encaminha para revisão casos com confiança inferior a 0.70.
    """

    @classmethod
    async def classify_question(
        cls,
        statement: str,
        options: List[Dict[str, str]],
        correct_option: str,
        banca_name: str = "Banca Examinadora",
        official_exam_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Classifica uma questão com saída estruturada via Gemini."""
        opts_str = "\n".join([f"({opt.get('key', '')}) {opt.get('text', '')}" for opt in options])
        user_prompt = f"""BANCA: {banca_name}
PROVA DE ORIGEM: {official_exam_name or 'Concurso Público Oficial'}

ENUNCIADO DA QUESTÃO:
{statement}

ALTERNATIVAS:
{opts_str}

GABARITO OFICIAL: {correct_option}

Analise e classifique a questão segundo o esquema psicométrico e devolva o JSON:"""

        try:
            raw_response = await ollama_service.generate_chat_response(
                user_prompt=user_prompt,
                system_prompt=TAXONOMY_SYSTEM_PROMPT,
                temperature=0.1,  # Baixa temperatura para determinismo
                format_json=True,
                num_predict=800,
            )

            # Extrai e limpa JSON da resposta
            clean_json = raw_response.strip()
            if clean_json.startswith("```json"):
                clean_json = clean_json[7:]
            if clean_json.startswith("```"):
                clean_json = clean_json[3:]
            if clean_json.endswith("```"):
                clean_json = clean_json[:-3]
            clean_json = clean_json.strip()

            data = json.loads(clean_json)

            # Normalização e validação de limites
            confidence = float(data.get("confianca_classificacao", 0.85))
            complexity = int(data.get("complexidade_estimada", 3))
            complexity = max(1, min(5, complexity))

            needs_review = confidence < 0.70

            return {
                "disciplina": data.get("disciplina", "Geral"),
                "assunto": data.get("assunto", "Não categorizado"),
                "subassunto": data.get("subassunto", "Geral"),
                "tipo_raciocinio": data.get("tipo_raciocinio", "Interpretação"),
                "tipo_cobranca": data.get("tipo_cobranca", "Conceitual"),
                "nivel_cognitivo_bloom": data.get("nivel_cognitivo_bloom", "Compreender"),
                "complexidade_estimada": complexity,
                "grau_contextualizacao": data.get("grau_contextualizacao", "Moderado"),
                "exigencia_normativa": bool(data.get("exigencia_normativa", False)),
                "presenca_calculo": bool(data.get("presenca_calculo", False)),
                "caracteristica_distratores": data.get("caracteristica_distratores", ""),
                "conceito_chave": data.get("conceito_chave", ""),
                "confianca_classificacao": round(confidence, 2),
                "needs_review": needs_review,
                "model_version": "gemini-flash-classification-v1",
            }
        except Exception as exc:
            logger.error(f"[BoardClassifierGemini] Falha ao classificar questão: {exc}")
            # Fallback seguro para auditoria
            return {
                "disciplina": "Revisão Necessária",
                "assunto": "Pendente de Classificação",
                "subassunto": "Pendente",
                "tipo_raciocinio": "Interpretação",
                "tipo_cobranca": "Conceitual",
                "nivel_cognitivo_bloom": "Compreender",
                "complexidade_estimada": 3,
                "grau_contextualizacao": "Moderado",
                "exigencia_normativa": False,
                "presenca_calculo": False,
                "caracteristica_distratores": "",
                "conceito_chave": "",
                "confianca_classificacao": 0.0,
                "needs_review": True,
                "model_version": "fallback-error",
            }


board_classifier = BoardClassifierGeminiService()
