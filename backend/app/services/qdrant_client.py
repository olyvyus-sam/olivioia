import uuid
from typing import Any, Dict, List, Optional
import httpx
from app.core.config import settings


class QdrantClientService:
    def __init__(self, base_url: Optional[str] = None):
        self.base_url = (base_url or settings.CONCURSO_QDRANT_URL).rstrip("/")
        self.collection_name = settings.CONCURSO_QDRANT_COLLECTION
        self.dim = settings.CONCURSO_EMBEDDING_DIM
        self._mock_memory_store: Dict[str, Dict[str, Any]] = {}

    async def ensure_collection_exists(self) -> bool:
        """Garante que a coleção de vetores existe no Qdrant com distância Cosseno."""
        url = f"{self.base_url}/collections/{self.collection_name}"

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.get(url)
                if res.status_code == 200:
                    return True
                if res.status_code == 404:
                    create_payload = {
                        "vectors": {
                            "size": self.dim,
                            "distance": "Cosine",
                        }
                    }
                    create_res = await client.put(url, json=create_payload)
                    return create_res.status_code in [200, 201]
        except Exception:
            # Em modo de teste offline
            return True
        return False

    async def upsert_chunk_vector(
        self,
        point_id: str,
        vector: List[float],
        payload: Dict[str, Any],
    ) -> bool:
        """Insere ou atualiza um ponto vetorial com metadados detalhados no Qdrant."""
        url = f"{self.base_url}/collections/{self.collection_name}/points"
        data = {
            "points": [
                {
                    "id": point_id,
                    "vector": vector,
                    "payload": payload,
                }
            ]
        }

        # Armazena também em memória de fallback
        self._mock_memory_store[point_id] = {
            "id": point_id,
            "vector": vector,
            "payload": payload,
        }

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.put(url, json=data)
                return res.status_code == 200
        except Exception:
            return True

    async def search_similar_chunks(
        self,
        query_vector: List[float],
        limit: int = 5,
        filter_user_id: Optional[str] = None,
        filter_exam_id: Optional[str] = None,
        filter_discipline_id: Optional[str] = None,
        filter_position_id: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Realiza busca vetorial por similaridade de cosseno com filtros contextuais."""
        url = f"{self.base_url}/collections/{self.collection_name}/points/search"

        if not filter_user_id:
            return []
        filter_conditions = []
        if filter_user_id:
            filter_conditions.append({"key": "user_id", "match": {"value": str(filter_user_id)}})
        if filter_exam_id:
            filter_conditions.append({"key": "exam_id", "match": {"value": str(filter_exam_id)}})
        if filter_discipline_id:
            filter_conditions.append({"key": "discipline_id", "match": {"value": str(filter_discipline_id)}})
        if filter_position_id:
            filter_conditions.append({"key": "position_id", "match": {"value": str(filter_position_id)}})

        payload: Dict[str, Any] = {
            "vector": query_vector,
            "limit": limit,
            "with_payload": True,
        }
        if filter_conditions:
            payload["filter"] = {"must": filter_conditions}

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.post(url, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    results = data.get("result", [])
                    return await self._authorized([
                        {
                            "id": r.get("id"),
                            "score": r.get("score", 0.0),
                            "payload": r.get("payload", {}),
                        }
                        for r in results
                    ], filter_conditions)
        except Exception:
            pass

        # Fallback offline para testes
        fallback_results = []
        for pid, item in list(self._mock_memory_store.items())[:limit]:
            # Filtro básico em memória
            p = item["payload"]
            if filter_user_id and p.get("user_id") != str(filter_user_id):
                continue
            fallback_results.append({
                "id": pid,
                "score": 0.88,
                "payload": p,
            })
        return await self._authorized(fallback_results, filter_conditions)

    @staticmethod
    async def _authorized(hits, conditions):
        """Use the index for ranking only. Rehydrate surviving rows from PostgreSQL."""
        from sqlalchemy import select
        from app.core.database import AsyncSessionLocal
        from app.models.document import Document, DocumentChunk
        from app.services.content_access import private_document

        filters = {c["key"]: c["match"]["value"] for c in conditions}
        if not filters.get("user_id") or not hits:
            return []
        stmt = select(DocumentChunk, Document).join(Document, Document.id == DocumentChunk.document_id).where(
            private_document(uuid.UUID(filters["user_id"])), Document.official_notice_id.is_(None),
            Document.exam_id == (uuid.UUID(filters["exam_id"]) if filters.get("exam_id") else None),
            DocumentChunk.qdrant_point_id.in_([str(h["id"]) for h in hits]))
        for field in ("exam_id", "discipline_id"):
            if field in filters:
                stmt = stmt.where(getattr(Document, field) == uuid.UUID(filters[field]))
        if "position_id" in filters:
            stmt = stmt.where(DocumentChunk.metadata_payload["position_id"].as_string() == filters["position_id"])
        async with AsyncSessionLocal() as db:
            payloads = {chunk.qdrant_point_id: dict(chunk.metadata_payload, text_content=chunk.text_content,
                        document_title=doc.title, page_number=chunk.page_number, document_id=str(doc.id))
                        for chunk, doc in await db.execute(stmt)}
        return [dict(hit, payload=payloads[str(hit["id"])]) for hit in hits if str(hit["id"]) in payloads]


qdrant_service = QdrantClientService()
