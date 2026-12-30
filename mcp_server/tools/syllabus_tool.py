"""MCP Tool: search_exam_syllabus

Consulta concursos reais do catálogo do backend (com fallback local) para fundamentar
planos e orientações dos agentes sem alucinação.
"""
import os
from typing import Any, Dict, List
import httpx

BACKEND_URL = os.getenv("CONCURSO_BACKEND_URL", "http://concurso-backend:8000/api/v1").rstrip("/")


def search_exam_syllabus(exam_title: str, query: str = "") -> Dict[str, Any]:
    """Busca editais e concursos reais no catálogo do Olivio AI."""
    exam_lower = (exam_title or "").strip().lower()
    query_lower = (query or "").strip().lower()

    try:
        resp = httpx.get(f"{BACKEND_URL}/catalog/public-exams", timeout=4.0)
        if resp.status_code == 200:
            exams = resp.json()
            matched: List[Dict[str, Any]] = []
            for ex in exams:
                hay = f"{ex.get('name', '')} {ex.get('institution', '')} {ex.get('board_name', '')}".lower()
                if not exam_lower or exam_lower in hay or (query_lower and query_lower in hay):
                    matched.append({
                        "exam_id": ex.get("id"),
                        "name": ex.get("name"),
                        "institution": ex.get("institution"),
                        "board": ex.get("board_name"),
                        "year": ex.get("year"),
                        "disciplines_count": ex.get("disciplines_count"),
                        "topics_count": ex.get("topics_count"),
                    })
            if matched:
                return {
                    "status": "success",
                    "source": "olivio_catalog_live",
                    "exam_title": exam_title,
                    "query": exam_title,
                    "matched_count": len(matched[:10]),
                    "total_matches": len(matched),
                    "syllabus": [
                        {"discipline": ex.get("name"), "topics": []}
                        for ex in matched[:10]
                    ],
                    "exams": matched[:10],
                }
    except Exception:
        pass

    fallback_syllabus = [
        {
            "discipline": "Direito Constitucional",
            "topics": [
                "Direitos e Deveres Individuais e Coletivos (Art. 5º da CF/88)",
                "Administração Pública e Servidores Públicos (Arts. 37 a 41)",
                "Poder Judiciário e Disposições Gerais (Arts. 92 a 100)",
            ],
        },
        {
            "discipline": "Direito Administrativo",
            "topics": [
                "Princípios da Administração Pública",
                "Atos Administrativos",
                "Nova Lei de Licitações e Contratos (Lei 14.133/2021)",
            ],
        },
        {
            "discipline": "Língua Portuguesa",
            "topics": [
                "Compreensão e interpretação de textos",
                "Concordância verbal e nominal",
                "Pontuação e sintaxe",
            ],
        },
    ]
    if query_lower:
        filtered = []
        for d in fallback_syllabus:
            matched_topics = [
                t for t in d["topics"]
                if query_lower in t.lower() or query_lower in d["discipline"].lower()
            ]
            if matched_topics:
                filtered.append({"discipline": d["discipline"], "topics": matched_topics})
        if filtered:
            fallback_syllabus = filtered

    return {
        "status": "success",
        "source": "fallback_reference",
        "exam_title": exam_title,
        "query": exam_title,
        "matched_count": len(fallback_syllabus),
        "total_matches": 1,
        "syllabus": fallback_syllabus,
        "exams": [
            {
                "name": exam_title or "Concurso Público Geral",
                "core_disciplines": [
                    "Língua Portuguesa",
                    "Direito Constitucional (CF/88)",
                    "Direito Administrativo (Lei 14.133/2021 e Lei 9.784/99)",
                    "Raciocínio Lógico",
                    "Informática",
                ],
            }
        ],
    }
