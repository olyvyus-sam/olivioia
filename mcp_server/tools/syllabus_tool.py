"""MCP Tool: search_exam_syllabus

Permite ao agente consultar os tópicos e sub-tópicos do edital de qualquer concurso.
"""
from typing import Any, Dict, List


def search_exam_syllabus(exam_title: str, query: str = "") -> Dict[str, Any]:
    """
    Busca o conteúdo programático verticalizado do concurso.
    """
    query_lower = query.lower()
    
    # Base de conhecimento de editais conhecidos (e expansível via backend)
    mock_syllabi = {
        "tj-sp": [
            {
                "discipline": "Direito Constitucional",
                "topics": [
                    "Direitos e Deveres Individuais e Coletivos (Art. 5º da CF/88)",
                    "Nacionalidade e Direitos Políticos (Arts. 12 a 16)",
                    "Administração Pública e Servidores Públicos (Arts. 37 a 41)",
                    "Poder Judiciário e Disposições Gerais (Arts. 92 a 100)",
                ],
            },
            {
                "discipline": "Direito Administrativo",
                "topics": [
                    "Conceito, fontes e princípios da Administração Pública",
                    "Poderes Administrativos: vinculado, discricionário, hierárquico, disciplinar e de polícia",
                    "Atos Administrativos: requisitos, atributos, anulação, revogação e convalidação",
                    "Nova Lei de Licitações e Contratos (Lei 14.133/2021)",
                    "Estatuto dos Funcionários Públicos Civis de SP (Lei 10.261/68)",
                ],
            },
            {
                "discipline": "Língua Portuguesa",
                "topics": [
                    "Compreensão e interpretação de textos",
                    "Ortografia oficial e acentuação gráfica",
                    "Concordância verbal e nominal",
                    "Regência verbal e nominal e emprego do sinal indicativo de crase",
                    "Pontuação e sintaxe da oração e do período",
                ],
            },
        ],
        "default": [
            {
                "discipline": "Conhecimentos Gerais & Legislação",
                "topics": [
                    "Princípios Fundamentais da República Federativa do Brasil",
                    "Regime Jurídico dos Servidores Públicos",
                    "Ética no Serviço Público e Lei de Improbidade Administrativa (Lei 8.429/92)",
                ],
            }
        ],
    }

    key = "tj-sp" if "tj" in exam_title.lower() or "escrevente" in exam_title.lower() else "default"
    syllabus = mock_syllabi.get(key, mock_syllabi["default"])

    results = []
    for d in syllabus:
        matched_topics = [t for t in d["topics"] if not query or query_lower in t.lower() or query_lower in d["discipline"].lower()]
        if matched_topics:
            results.append({
                "discipline": d["discipline"],
                "topics": matched_topics,
            })

    return {
        "status": "success",
        "exam_title": exam_title,
        "matched_count": len(results),
        "syllabus": results or syllabus,
    }
