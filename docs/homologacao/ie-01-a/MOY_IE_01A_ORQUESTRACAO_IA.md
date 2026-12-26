# MOY IE-01-A — Inventário Oficial e Matriz Real de Orquestração de IA

- **Grok (xAI) REMOVIDO** integralmente do código operacional, endpoints e testes (verificado por Playwright e pytest).

| Tarefa | Provedor Principal | Modelo | Validador Independente | Fallback | Latência Medida (Real) | Privacidade / Limites |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| Extração autônoma de edital | Gemini | `gemini-flash-lite-latest` | Regras determinísticas + SSOT | Groq gratuito → Qwen local | `1540 ms` | Apenas texto sanitizado (sem PII) |
| Geração de questões inéditas | Gemini | `gemini-flash-lite-latest` | Groq gratuito (`olivio-groq`) | Groq gratuito → Qwen local | `3576–6307 ms` | Fontes aprovadas + BGE-M3 dedup |
| Revisão adversarial rápida | Groq Gratuito (LiteLLM) | `olivio-groq` | Determinístico 5 dimensões | NVIDIA Lightning → Qwen local | `561 ms` | Modalidade gratuita + circuit breaker HTTP 429 |
| Revisão crítica pública | NVIDIA Lightning | `nvidia/nemotron-3.5-lightning-30b-a3b` | Determinístico | Qwen local | `4302 ms` | Gate fail-closed (somente fontes públicas, zero PII) |
| Fallback de PDF/tabelas | NVIDIA Parse | `nvidia/nemotron-3.5-parse` | `pypdf` primário | `pypdf` + marcação pendente | `6565 ms` (probe) | Gate fail-closed + semáforo de concorrência |
| Inferência local privada | Ollama (runtime) | `qwen2.5:7b-instruct-q4_K_M`, `qwen2.5:1.5b` | Determinístico | Dossiê verificado | `4664 ms` (1.5b) | 100% local (limite 10 GiB) |
| Embeddings & dedup semântica | Ollama (runtime) | `bge-m3:latest` | Cosseno `< 0.90` | Hash SHA-256 | `2789 ms` (1024-dim) | 100% local |
