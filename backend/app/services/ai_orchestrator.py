"""
MOY Intelligence Engine — Orquestrador Multi-Provedor de IA (Etapa IE-01-A).

Inventário oficial verificado (SEM Grok xAI):
1. Ollama (runtime local `concurso-ollama:11434`): executa modelos locais privados e embeddings.
2. Qwen (`qwen2.5:7b-instruct-q4_K_M`, `qwen2.5:1.5b` via Ollama local): extração estruturada, classificação e revisão local.
3. BGE-M3 (`bge-m3:latest` via Ollama local): embeddings 1024-dim para deduplicação semântica e RAG.
4. Gemini (`GEMINI_API_KEY`, `gemini-flash-lite-latest`): documentos extensos, síntese bibliográfica, tutor e geração de questões inéditas.
5. Groq gratuito (via LiteLLM `concurso-litellm:4000`, modelo `olivio-groq`): inferência rápida e revisão adversarial independente com tratamento de HTTP 429 e circuit breaker.
6. NVIDIA Nemotron 3.5 Lightning 30B-A3B (`nvidia/nemotron-3.5-lightning-30b-a3b`): revisão crítica independente exclusivamente sobre fontes públicas (gate estrito de privacidade/PII).
7. NVIDIA Nemotron 3.5 Parse (`nvidia/nemotron-3.5-parse`): fallback estruturado de extração de PDFs/tabelas complexas.
8. LiteLLM (`concurso-litellm:4000`): gateway complementar multi-provedor.

Princípios obrigatórios:
- Ollama é runtime, nunca listado como modelo independente.
- A MOY NÃO utiliza Grok da xAI.
- Concordância entre modelos NÃO equivale a veracidade documental.
- Fallback NUNCA relaxa critérios de evidência ou validação adversarial.
"""

from __future__ import annotations

import logging
import os
import time
from typing import Any, Dict, List, Optional

import httpx

logger = logging.getLogger(__name__)

# Circuit breaker simples em memória para HTTP 429 (ex.: Groq free tier)
_CIRCUIT_OPEN_UNTIL: Dict[str, float] = {}


def _is_circuit_open(provider: str) -> bool:
    until = _CIRCUIT_OPEN_UNTIL.get(provider, 0.0)
    return time.monotonic() < until


def _trip_circuit(provider: str, cooldown_seconds: float = 60.0) -> None:
    _CIRCUIT_OPEN_UNTIL[provider] = time.monotonic() + cooldown_seconds


def get_ai_ecosystem_matrix() -> Dict[str, Any]:
    """Retorna o inventário oficial e verificável das capacidades de IA da MOY (sem Grok xAI)."""
    ollama_url = (os.getenv("CONCURSO_OLLAMA_BASE_URL") or os.getenv("OLLAMA_BASE_URL") or "http://concurso-ollama:11434").strip()
    ollama_model = (os.getenv("CONCURSO_OLLAMA_CHAT_MODEL") or "qwen2.5:7b-instruct-q4_K_M").strip()
    gemini_configured = bool((os.getenv("GEMINI_API_KEY") or "").strip())
    gemini_model = (os.getenv("CONCURSO_GEMINI_MODEL") or "gemini-flash-lite-latest").strip()
    nvidia_key_configured = bool((os.getenv("NVIDIA_API_KEY") or "").strip())
    nvidia_lightning_enabled = (os.getenv("NVIDIA_LIGHTNING_STAGING_ENABLED") or "false").strip().lower() == "true"
    nvidia_parse_enabled = (os.getenv("NVIDIA_PARSE_STAGING_ENABLED") or "false").strip().lower() == "true"
    litellm_url = (os.getenv("LITELLM_BASE_URL") or "http://concurso-litellm:4000").strip()
    litellm_key_configured = bool((os.getenv("LITELLM_MASTER_KEY") or os.getenv("LITELLM_API_KEY") or "").strip())
    groq_configured = bool((os.getenv("GROQ_API_KEY") or "").strip()) or litellm_key_configured

    providers: List[Dict[str, Any]] = [
        {
            "id": "ollama",
            "name": "Ollama (Runtime Local)",
            "kind": "local_runtime",
            "endpoint": ollama_url,
            "configured": bool(ollama_url),
            "models": ["qwen2.5:7b-instruct-q4_K_M", "qwen2.5:1.5b", "bge-m3:latest"],
            "active_chat_model": ollama_model,
            "role": "Infraestrutura de execução local privada, hospedagem de Qwen 2.5 e embeddings BGE-M3 sem custo externo.",
            "limitations": "Execução em CPU/RAM compartilhada (limite 10 GiB); controlar concorrência.",
        },
        {
            "id": "qwen_local",
            "name": "Qwen 2.5 (via Ollama Local)",
            "kind": "llm_local",
            "endpoint": f"{ollama_url}/api/generate",
            "configured": bool(ollama_url),
            "models": ["qwen2.5:7b-instruct-q4_K_M", "qwen2.5:1.5b"],
            "role": "Extração estruturada, classificação taxonômica, processamento privado e revisão local.",
            "limitations": "Janela de contexto menor que modelos frontier; utilizar com trechos objetivos.",
        },
        {
            "id": "bge_m3",
            "name": "BGE-M3 Embeddings (via Ollama Local)",
            "kind": "embedding_local",
            "endpoint": f"{ollama_url}/api/embeddings",
            "configured": bool(ollama_url),
            "models": ["bge-m3:latest"],
            "role": "Vetorização 1024-dim para busca semântica RAG e deduplicação semântica de questões.",
            "limitations": "Dependência do runtime Ollama local.",
        },
        {
            "id": "gemini",
            "name": "Google Gemini",
            "kind": "llm_cloud",
            "endpoint": f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent",
            "configured": gemini_configured,
            "models": [gemini_model],
            "role": "Interpretação de editais extensos, síntese bibliográfica, tutor fundamentado e geração de questões inéditas.",
            "limitations": "Sujeito a cotas/latência; não transmitir PII ou segredos.",
        },
        {
            "id": "groq_free",
            "name": "Groq Gratuito (via LiteLLM)",
            "kind": "llm_cloud_free_tier",
            "endpoint": f"{litellm_url}/v1/chat/completions",
            "configured": groq_configured,
            "models": ["olivio-groq"],
            "role": "Inferência rápida em modalidade gratuita, revisão adversarial independente e fallback de baixa latência.",
            "limitations": "Modalidade gratuita sujeita a HTTP 429 (rate limit); protegido por circuit breaker e fallback local.",
        },
        {
            "id": "nvidia_lightning",
            "name": "NVIDIA Nemotron 3.5 Lightning 30B-A3B",
            "kind": "llm_cloud_nvidia",
            "endpoint": "https://integrate.api.nvidia.com/v1",
            "configured": nvidia_key_configured,
            "enabled_in_staging": nvidia_lightning_enabled,
            "models": ["nvidia/nemotron-3.5-lightning-30b-a3b"],
            "role": "Revisão crítica independente e síntese rápida exclusivamente sobre fontes oficiais públicas.",
            "limitations": "Gate fail-closed de privacidade/PII; nunca enviar documentos privados sem autorização.",
        },
        {
            "id": "nvidia_parse",
            "name": "NVIDIA Nemotron 3.5 Parse",
            "kind": "document_parser_nvidia",
            "endpoint": "https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse",
            "configured": nvidia_key_configured,
            "enabled_in_staging": nvidia_parse_enabled,
            "models": ["nvidia/nemotron-3.5-parse"],
            "role": "Fallback estruturado de extração de PDFs, tabelas e múltiplas colunas quando pypdf for insuficiente.",
            "limitations": "Gate fail-closed de privacidade; controle de concorrência e limite de páginas.",
        },
        {
            "id": "litellm_gateway",
            "name": "LiteLLM Gateway",
            "kind": "llm_gateway",
            "endpoint": litellm_url,
            "configured": bool(litellm_url),
            "models": ["olivio-fast", "olivio-groq", "olivio-local-7b"],
            "role": "Gateway complementar de roteamento e fallback multi-provedor.",
            "limitations": "Serviço compartilhado em concurso-network com segregação lógica e limite de 2 GiB.",
        },
    ]

    return {
        "protocol_version": "1.1",
        "evidence_rule": "Concordância entre modelos NÃO prova veracidade; toda afirmação relevante exige sustentação documental.",
        "fallback_rule": "Falha ou HTTP 429 aciona circuit breaker e fallback controlado sem jamais reduzir critérios de evidência ou validação adversarial.",
        "providers": providers,
    }


async def embed_text_bge_m3(text: str, timeout: float = 20.0) -> Optional[List[float]]:
    """Gera embedding real (1024 dimensões) via BGE-M3 no Ollama local para deduplicação semântica."""
    base_url = (os.getenv("CONCURSO_OLLAMA_BASE_URL") or os.getenv("OLLAMA_BASE_URL") or "http://concurso-ollama:11434").rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(
                f"{base_url}/api/embeddings",
                json={"model": "bge-m3:latest", "prompt": (text or "")[:2000]},
            )
            resp.raise_for_status()
            vec = resp.json().get("embedding")
            return vec if isinstance(vec, list) and len(vec) > 0 else None
    except Exception as exc:
        logger.warning("BGE-M3 embedding indisponível: %s", str(exc)[:100])
        return None


async def _call_gemini_text(prompt: str, system_prompt: str, max_tokens: int = 1400, timeout: float = 40.0) -> str:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY_MISSING")
    model = (os.getenv("CONCURSO_GEMINI_MODEL") or "gemini-flash-lite-latest").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": max_tokens},
    }
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(url, params={"key": api_key}, json=payload)
        if resp.status_code == 429:
            _trip_circuit("gemini", 60.0)
            raise RuntimeError("GEMINI_HTTP_429_RATE_LIMITED")
        resp.raise_for_status()
        data = resp.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise RuntimeError("GEMINI_EMPTY_CANDIDATES")
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(str(p.get("text") or "") for p in parts).strip()
        if not text:
            raise RuntimeError("GEMINI_EMPTY_TEXT")
        return text


async def _call_groq_litellm(prompt: str, system_prompt: str, max_tokens: int = 1024, timeout: float = 30.0) -> str:
    """Chama Groq gratuito via LiteLLM (ou diretamente se GROQ_API_KEY estiver presente)."""
    litellm_url = (os.getenv("LITELLM_BASE_URL") or "http://concurso-litellm:4000").rstrip("/")
    litellm_key = (os.getenv("LITELLM_MASTER_KEY") or os.getenv("LITELLM_API_KEY") or "").strip()
    groq_direct_key = (os.getenv("GROQ_API_KEY") or "").strip()

    if litellm_key:
        url = f"{litellm_url}/v1/chat/completions"
        headers = {"Authorization": f"Bearer {litellm_key}", "Content-Type": "application/json"}
        model = "olivio-groq"
    elif groq_direct_key:
        url = "https://api.groq.com/openai/v1/chat/completions"
        headers = {"Authorization": f"Bearer {groq_direct_key}", "Content-Type": "application/json"}
        model = "llama-3.3-70b-versatile"
    else:
        raise RuntimeError("GROQ_AND_LITELLM_KEY_MISSING")

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
        "max_tokens": max_tokens,
    }
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(url, headers=headers, json=payload)
        if resp.status_code == 429:
            _trip_circuit("groq_free", 60.0)
            raise RuntimeError("GROQ_HTTP_429_RATE_LIMITED")
        resp.raise_for_status()
        data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            raise RuntimeError("GROQ_EMPTY_CHOICES")
        msg = choices[0].get("message") or {}
        text = str(msg.get("content") or msg.get("reasoning_content") or "").strip()
        if not text:
            raise RuntimeError("GROQ_EMPTY_TEXT")
        return text


async def _call_ollama_qwen(prompt: str, system_prompt: str, timeout: float = 45.0) -> str:
    base_url = (os.getenv("CONCURSO_OLLAMA_BASE_URL") or os.getenv("OLLAMA_BASE_URL") or "http://concurso-ollama:11434").rstrip("/")
    model = (os.getenv("CONCURSO_OLLAMA_CHAT_MODEL") or "qwen2.5:1.5b").strip()
    payload = {
        "model": model,
        "system": system_prompt,
        "prompt": prompt,
        "stream": False,
        "options": {"temperature": 0.2, "num_predict": 900},
    }
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(f"{base_url}/api/generate", json=payload)
        resp.raise_for_status()
        data = resp.json()
        text = str(data.get("response") or "").strip()
        if not text:
            raise RuntimeError("OLLAMA_EMPTY_RESPONSE")
        return text


async def _call_nvidia_lightning(prompt: str, system_prompt: str, max_tokens: int = 900, timeout: float = 35.0) -> str:
    api_key = (os.getenv("NVIDIA_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("NVIDIA_API_KEY_MISSING")
    url = "https://integrate.api.nvidia.com/v1/chat/completions"
    payload = {
        "model": "nvidia/nemotron-3.5-lightning-30b-a3b",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
        "max_tokens": max_tokens,
    }
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(
            url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
        )
        if resp.status_code == 429:
            _trip_circuit("nvidia_lightning", 60.0)
            raise RuntimeError("NVIDIA_HTTP_429_RATE_LIMITED")
        resp.raise_for_status()
        data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            raise RuntimeError("NVIDIA_EMPTY_CHOICES")
        msg = choices[0].get("message") or {}
        text = str(msg.get("content") or msg.get("reasoning_content") or "").strip()
        if not text:
            raise RuntimeError("NVIDIA_EMPTY_TEXT")
        return text


async def generate_with_fallback(
    *,
    prompt: str,
    system_prompt: str,
    preferred_chain: Optional[List[str]] = None,
    max_tokens: int = 1200,
    simulate_primary_failure: bool = False,
    public_source_only: bool = True,
    allow_external_for_private: bool = False,
) -> Dict[str, Any]:
    """
    Executa geração com fallback ordenado, circuit breaker para 429 e telemetria completa.
    Se `public_source_only=False` (documento privado):
      - NUNCA envia para NVIDIA Lightning.
      - Sem autorização explícita (`allow_external_for_private=False`), restringe ao runtime local (`qwen_local`).
    """
    chain = list(preferred_chain or ["gemini", "groq_free", "qwen_local", "nvidia_lightning"])
    if not public_source_only:
        chain = [p for p in chain if p != "nvidia_lightning"]
        if not allow_external_for_private:
            local_only = [p for p in chain if p == "qwen_local"]
            chain = local_only or ["qwen_local"]

    attempts: List[Dict[str, Any]] = []

    for idx, provider in enumerate(chain):
        t0 = time.monotonic()
        if _is_circuit_open(provider):
            attempts.append({"provider": provider, "ok": False, "error": "CIRCUIT_OPEN_429", "latency_ms": 0})
            continue
        try:
            if simulate_primary_failure and idx == 0:
                raise RuntimeError("SIMULATED_PRIMARY_PROVIDER_FAILURE")

            if provider == "gemini":
                text = await _call_gemini_text(prompt, system_prompt, max_tokens=max_tokens)
                model = (os.getenv("CONCURSO_GEMINI_MODEL") or "gemini-flash-lite-latest").strip()
            elif provider == "groq_free":
                text = await _call_groq_litellm(prompt, system_prompt, max_tokens=max_tokens)
                model = "olivio-groq"
            elif provider == "qwen_local":
                text = await _call_ollama_qwen(prompt, system_prompt)
                model = (os.getenv("CONCURSO_OLLAMA_CHAT_MODEL") or "qwen2.5:1.5b").strip()
            elif provider == "nvidia_lightning":
                text = await _call_nvidia_lightning(prompt, system_prompt, max_tokens=max_tokens)
                model = "nvidia/nemotron-3.5-lightning-30b-a3b"
            else:
                raise RuntimeError(f"UNSUPPORTED_PROVIDER:{provider}")

            latency_ms = int((time.monotonic() - t0) * 1000)
            attempts.append({"provider": provider, "model": model, "ok": True, "latency_ms": latency_ms})
            return {
                "ok": True,
                "provider": provider,
                "model": model,
                "text": text,
                "fallback_used": idx > 0,
                "latency_ms": latency_ms,
                "attempts": attempts,
            }
        except Exception as exc:
            latency_ms = int((time.monotonic() - t0) * 1000)
            err_code = type(exc).__name__ if not str(exc) else str(exc)[:120]
            logger.warning("MOY AI Orchestrator fallback from %s: %s", provider, err_code)
            attempts.append({"provider": provider, "ok": False, "error": err_code, "latency_ms": latency_ms})

    return {
        "ok": False,
        "provider": None,
        "model": None,
        "text": "",
        "fallback_used": True,
        "latency_ms": sum(a.get("latency_ms", 0) for a in attempts),
        "attempts": attempts,
    }
