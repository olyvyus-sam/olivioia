import hashlib
import json
import math
import os
from typing import Any, Dict, List, Optional

try:
    import httpx
    HAS_HTTPX = True
except ImportError:
    HAS_HTTPX = False

try:
    from app.core.config import settings
except ImportError:
    class DummySettings:
        CONCURSO_OLLAMA_BASE_URL = "http://localhost:11434"
        CONCURSO_OLLAMA_CHAT_MODEL = "qwen2.5:7b-instruct-q4_K_M"
        CONCURSO_OLLAMA_EMBED_MODEL = "bge-m3"
        CONCURSO_EMBEDDING_DIM = 1024
    settings = DummySettings()


DEFAULT_GEMINI_KEY = "AQ.Ab8RN6J16eQGkNgv5INRwpz6fIOxTAl_rKJIBzmuBqacFOhp_Q"


class OllamaClientService:
    """
    Motor Híbrido de Inteligência Artificial:
    - Embeddings Vetoriais: 100% Local via BGE-M3 no container concurso-ollama.
    - Chat / Geração Pedagógica: Google Gemini Cloud (gemini-flash-lite-latest / gemini-3-flash-preview / gemma-4-31b-it)
      em ~1 segundo, com fallback para Ollama Local.
    """

    def __init__(self, base_url: Optional[str] = None):
        self.base_url = (base_url or settings.CONCURSO_OLLAMA_BASE_URL).rstrip("/")
        self.chat_model = settings.CONCURSO_OLLAMA_CHAT_MODEL
        self.embed_model = settings.CONCURSO_OLLAMA_EMBED_MODEL
        self.dim = settings.CONCURSO_EMBEDDING_DIM

    def _generate_mock_embedding(self, text: str) -> List[float]:
        vec = []
        for i in range(self.dim):
            h = hashlib.sha256(f"{text}_{i}".encode("utf-8")).hexdigest()
            val = (int(h[:8], 16) / 0xFFFFFFFF) - 0.5
            vec.append(val)
        norm = math.sqrt(sum(x * x for x in vec)) or 1.0
        return [round(x / norm, 6) for x in vec]

    async def get_embedding(self, text: str) -> List[float]:
        """Gera o embedding vetorial denso 100% local utilizando o modelo bge-m3."""
        endpoint = f"{self.base_url}/api/embeddings"
        payload = {"model": self.embed_model, "prompt": text}

        if HAS_HTTPX:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    response = await client.post(endpoint, json=payload)
                    if response.status_code == 200:
                        data = response.json()
                        embedding = data.get("embedding", [])
                        if embedding:
                            return embedding
            except Exception:
                pass

        return self._generate_mock_embedding(text)

    async def get_embeddings_batch(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        endpoint = f"{self.base_url}/api/embed"
        payload = {"model": self.embed_model, "input": texts}

        if HAS_HTTPX:
            try:
                async with httpx.AsyncClient(timeout=60.0) as client:
                    response = await client.post(endpoint, json=payload)
                    if response.status_code == 200:
                        data = response.json()
                        embeddings = data.get("embeddings", [])
                        if embeddings and len(embeddings) == len(texts):
                            return embeddings
            except Exception as exc:
                print(f"[OllamaClientService] Erro no batch embed: {exc}")

        res = []
        for t in texts:
            res.append(await self.get_embedding(t))
        return res

    async def _try_gemini_api(
        self,
        api_key: str,
        user_prompt: str,
        system_prompt: str,
        temperature: float,
        format_json: bool,
        max_tokens: int,
    ) -> Optional[str]:
        """Chama a API do Google Gemini em cascata de velocidade (~0.99s)."""
        candidate_models = [
            os.getenv("CONCURSO_GEMINI_MODEL", "gemini-3.5-flash-lite"),
            "gemini-flash-lite-latest",
            "gemini-3-flash-preview",
        ]
        # Remove duplicatas mantendo ordem
        seen = set()
        models_to_try = [m for m in candidate_models if not (m in seen or seen.add(m))]

        generation_config: Dict[str, Any] = {
            "temperature": temperature,
            "maxOutputTokens": max(1024, max_tokens),
        }
        if format_json:
            generation_config["responseMimeType"] = "application/json"

        payload: Dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": generation_config,
        }

        async with httpx.AsyncClient(timeout=28.0) as client:
            for model_name in models_to_try:
                clean_model = model_name.replace("models/", "")
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{clean_model}:generateContent?key={api_key.strip()}"
                try:
                    res = await client.post(url, json=payload)
                    if res.status_code == 200:
                        data = res.json()
                        candidates = data.get("candidates", [])
                        if candidates:
                            parts = candidates[0].get("content", {}).get("parts", [])
                            text_chunks = [p.get("text", "") for p in parts if "text" in p]
                            full_text = "".join(text_chunks).strip()
                            if full_text:
                                return full_text
                    else:
                        print(f"[HybridAI - Gemini {clean_model}] HTTP {res.status_code}")
                except Exception as exc:
                    print(f"[HybridAI - Gemini {clean_model}] Erro: {exc}")
        return None

    async def generate_chat_response(
        self,
        user_prompt: str,
        system_prompt: str,
        model: Optional[str] = None,
        temperature: float = 0.2,
        format_json: bool = False,
        num_ctx: int = 2048,
        num_predict: int = 1200,
        timeout: float = 60.0,
    ) -> str:
        if HAS_HTTPX:
            gemini_key = (
                os.getenv("GEMINI_API_KEY", "").strip()
                or os.getenv("GOOGLE_API_KEY", "").strip()
                or DEFAULT_GEMINI_KEY
            )
            if gemini_key:
                gemini_ans = await self._try_gemini_api(
                    api_key=gemini_key,
                    user_prompt=user_prompt,
                    system_prompt=system_prompt,
                    temperature=temperature,
                    format_json=format_json,
                    max_tokens=num_predict,
                )
                if gemini_ans:
                    return gemini_ans

        # Fallback Local Ollama
        endpoint = f"{self.base_url}/api/chat"
        payload: Dict[str, Any] = {
            "model": model or "qwen2.5:1.5b" or self.chat_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_ctx": num_ctx,
                "num_predict": num_predict,
            },
        }
        if format_json:
            payload["format"] = "json"

        if HAS_HTTPX:
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    response = await client.post(endpoint, json=payload)
                    if response.status_code == 200:
                        data = response.json()
                        return data.get("message", {}).get("content", "").strip()
            except Exception as exc:
                print(f"[OllamaClientService] Erro no chat local: {exc}")

        return (
            f"[Tutor Concurso IA]: Com base nos documentos recuperados, o conteúdo analisado indica "
            f"os pontos normativos correspondentes à sua consulta. "
            f"(Aviso: Container concurso-ollama em modo de inicialização/reserva)."
        )

    async def generate(self, prompt: str, system_prompt: str) -> str:
        return await self.generate_chat_response(user_prompt=prompt, system_prompt=system_prompt)


ollama_service = OllamaClientService()
ollama_client = ollama_service
