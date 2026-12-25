"""
MOY Intelligence Engine — Orquestrador Multi-Provedor de IA (Etapa 03).

Inventário real e verificado dos recursos do ecossistema MOY:
1. Ollama (runtime local `concurso-ollama:11434`): executa modelos locais privados sem custo externo.
2. Qwen (modelos `qwen2.5:7b-instruct-q4_K_M`, `qwen2.5:1.5b` no Ollama local; `bge-m3` embeddings):
   extração estruturada, classificação semântica e revisão local privada.
3. Gemini (`GEMINI_API_KEY`, `gemini-flash-lite-latest`): interpretação de documentos extensos,
   síntese bibliográfica, geração pedagógica e questões fundamentadas.
4. NVIDIA Nemotron 3.5 Lightning 30B-A3B (`nvidia_lightning_client.py`):
   síntese rápida e revisão adversarial independente (apenas fontes públicas, com gate de privacidade).
5. NVIDIA Nemotron 3.5 Parse (`nvidia_parse_client.py`):
   extração estruturada de PDFs/tabelas complexas como fallback controlado ao `pypdf`.
6. Groq via LiteLLM (`olivio-groq` / `GROQ_API_KEY`): inferência rápida complementar quando configurada.
7. Grok (xAI — `XAI_API_KEY`): adaptador opcional; reportado honestamente como `not_configured`
   enquanto a credencial não estiver presente no ambiente.

Princípios obrigatórios:
- Ollama é runtime, nunca listado como modelo independente.
- Concordância entre modelos NÃO equivale a veracidade documental.
- Fallback NUNCA relaxa critérios de sustentação bibliográfica ou validação adversarial.
- Telemetria de provedor, modelo, latência e fallback sem expor segredos.
"""

from __future__ import annotations

import logging
import os
import time
from typing import Any, Dict, List, Optional

import httpx

logger = logging.getLogger(__name__)


def get_ai_ecosystem_matrix() -> Dict[str, Any]:
    """Retorna o inventário real e verificável das capacidades de IA no ambiente atual."""
    ollama_url = (os.getenv("CONCURSO_OLLAMA_BASE_URL") or os.getenv("OLLAMA_BASE_URL") or "http://concurso-ollama:11434").strip()
    ollama_model = (os.getenv("CONCURSO_OLLAMA_CHAT_MODEL") or "qwen2.5:7b-instruct-q4_K_M").strip()
    gemini_configured = bool((os.getenv("GEMINI_API_KEY") or "").strip())
    gemini_model = (os.getenv("CONCURSO_GEMINI_MODEL") or "gemini-flash-lite-latest").strip()
    nvidia_key_configured = bool((os.getenv("NVIDIA_API_KEY") or "").strip())
    nvidia_lightning_enabled = (os.getenv("NVIDIA_LIGHTNING_STAGING_ENABLED") or "false").strip().lower() == "true"
    nvidia_parse_enabled = (os.getenv("NVIDIA_PARSE_STAGING_ENABLED") or "false").strip().lower() == "true"
    groq_configured = bool((os.getenv("GROQ_API_KEY") or "").strip())
    xai_grok_configured = bool((os.getenv("XAI_API_KEY") or os.getenv("GROK_API_KEY") or "").strip())
    litellm_url = (os.getenv("LITELLM_BASE_URL") or "http://concurso-litellm:4000").strip()

    providers: List[Dict[str, Any]] = [
        {
            "id": "ollama",
            "name": "Ollama (Runtime Local)",
            "kind": "local_runtime",
            "endpoint": ollama_url,
            "configured": bool(ollama_url),
            "models": ["qwen2.5:7b-instruct-q4_K_M", "qwen2.5:1.5b", "bge-m3:latest"],
            "active_chat_model": ollama_model,
            "role": "Infraestrutura de execução local privada, embeddings (bge-m3) e fallback sem dependência externa.",
            "limitations": "Execução em CPU/RAM compartilhada no host; controlar concorrência e memória.",
        },
        {
            "id": "qwen_local",
            "name": "Qwen 2.5 (via Ollama Local)",
            "kind": "llm_local",
            "endpoint": f"{ollama_url}/api/generate",
            "configured": bool(ollama_url),
            "models": ["qwen2.5:7b-instruct-q4_K_M", "qwen2.5:1.5b"],
            "role": "Extração estruturada, classificação taxonômica, processamento privado e revisão local.",
            "limitations": "Janela de contexto e raciocínio complexo inferiores a modelos frontier; usar com contexto enxuto.",
        },
        {
            "id": "gemini",
            "name": "Google Gemini",
            "kind": "llm_cloud",
            "endpoint": f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent",
            "configured": gemini_configured,
            "models": [gemini_model],
            "role": "Interpretação de documentos extensos, síntese bibliográfica, tutor fundamentado e geração de questões inéditas.",
            "limitations": "Sujeito a cota/latência de rede; nunca enviar segredos ou dados pessoais sem necessidade.",
        },
        {
            "id": "nvidia_lightning",
            "name": "NVIDIA Nemotron 3.5 Lightning 30B-A3B",
            "kind": "llm_cloud_nvidia",
            "endpoint": "https://integrate.api.nvidia.com/v1",
            "configured": nvidia_key_configured,
            "enabled_in_staging": nvidia_lightning_enabled,
            "models": ["nvidia/nemotron-3.5-lightning-30b-a3b"],
            "role": "Revisão crítica independente, contestação adversarial e síntese rápida exclusivamente sobre fontes públicas.",
            "limitations": "Gate estrito de privacidade/PII (apenas fontes oficiais públicas); ativação controlada por flag.",
        },
        {
            "id": "nvidia_parse",
            "name": "NVIDIA Nemotron 3.5 Parse",
            "kind": "document_parser_nvidia",
            "endpoint": "https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse",
            "configured": nvidia_key_configured,
            "enabled_in_staging": nvidia_parse_enabled,
            "models": ["nvidia/nemotron-3.5-parse"],
            "role": "Fallback estruturado de extração de PDFs, quadros de vagas e tabelas complexas quando pypdf for insuficiente.",
            "limitations": "Gate fail-closed de privacidade; controle de concorrência e limite de páginas.",
        },
        {
            "id": "grok_xai",
            "name": "Grok (xAI)",
            "kind": "llm_cloud_optional",
            "endpoint": "https://api.x.ai/v1/chat/completions",
            "configured": xai_grok_configured,
            "models": ["grok-2-latest"] if xai_grok_configured else [],
            "role": "Contestação independente complementar (habilitado somente quando XAI_API_KEY estiver configurada).",
            "limitations": "Credencial XAI_API_KEY não configurada neste ambiente; revisão independente delegada a NVIDIA Lightning / Qwen local.",
        },
        {
            "id": "groq_litellm",
            "name": "Groq / LiteLLM Gateway",
            "kind": "llm_gateway",
            "endpoint": litellm_url,
            "configured": groq_configured,
            "models": ["olivio-fast", "olivio-groq", "olivio-local-7b"],
            "role": "Gateway multi-provedor e fallback rápido configurado no ecossistema.",
            "limitations": "Depende da disponibilidade do container concurso-litellm e cotas dos provedores upstream.",
        },
    ]

    return {
        "protocol_version": "1.0",
        "evidence_rule": "Concordância entre modelos NÃO prova veracidade; toda afirmação relevante exige sustentação documental.",
        "fallback_rule": "Falha de provedor aciona fallback controlado sem jamais reduzir critérios de evidência ou validação adversarial.",
        "providers": providers,
    }


async def _call_gemini_text(prompt: str, system_prompt: str, max_tokens: int = 1024, timeout: float = 35.0) -> str:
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


async def _call_ollama_qwen(prompt: str, system_prompt: str, timeout: float = 45.0) -> str:
    base_url = (os.getenv("CONCURSO_OLLAMA_BASE_URL") or os.getenv("OLLAMA_BASE_URL") or "http://concurso-ollama:11434").rstrip("/")
    model = (os.getenv("CONCURSO_OLLAMA_CHAT_MODEL") or "qwen2.5:1.5b").strip()
    payload = {
        "model": model,
        "system": system_prompt,
        "prompt": prompt,
        "stream": False,
        "options": {"temperature": 0.2, "num_predict": 700},
    }
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(f"{base_url}/api/generate", json=payload)
        resp.raise_for_status()
        data = resp.json()
        text = str(data.get("response") or "").strip()
        if not text:
            raise RuntimeError("OLLAMA_EMPTY_RESPONSE")
        return text


async def _call_nvidia_lightning(prompt: str, system_prompt: str, max_tokens: int = 800, timeout: float = 35.0) -> str:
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
        resp.raise_for_status()
        data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            raise RuntimeError("NVIDIA_EMPTY_CHOICES")
        text = str(((choices[0].get("message") or {}).get("content")) or "").strip()
        if not text:
            raise RuntimeError("NVIDIA_EMPTY_TEXT")
        return text


async def generate_with_fallback(
    *,
    prompt: str,
    system_prompt: str,
    preferred_chain: Optional[List[str]] = None,
    max_tokens: int = 1024,
    simulate_primary_failure: bool = False,
) -> Dict[str, Any]:
    """
    Executa geração com fallback ordenado e telemetria completa.
    Se todos os provedores falharem, retorna status='unavailable' (nunca inventa resposta).
    """
    chain = preferred_chain or ["gemini", "qwen_local", "nvidia_lightning"]
    attempts: List[Dict[str, Any]] = []

    for idx, provider in enumerate(chain):
        t0 = time.monotonic()
        try:
            if simulate_primary_failure and idx == 0:
                raise RuntimeError("SIMULATED_PRIMARY_PROVIDER_FAILURE")

            if provider == "gemini":
                text = await _call_gemini_text(prompt, system_prompt, max_tokens=max_tokens)
                model = (os.getenv("CONCURSO_GEMINI_MODEL") or "gemini-flash-lite-latest").strip()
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
