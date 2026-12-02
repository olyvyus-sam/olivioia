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
                    "source": "olivio_catalog_live",
                    "query": exam_title,
                    "total_matches": len(matched),
                    "exams": matched[:10],
                }
    except Exception:
        pass

    return {
        "source": "fallback_reference",
        "query": exam_title,
        "total_matches": 1,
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
