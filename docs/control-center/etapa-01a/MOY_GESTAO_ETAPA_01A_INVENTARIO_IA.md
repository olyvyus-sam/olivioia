# MOY_GESTAO_ETAPA_01A_INVENTARIO_IA.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Inventário Oficial de Inteligência Artificial  
**Data:** 2026-12-25 (America/Recife)

---

## 1. Correção Definitiva (GROQ Gratuito vs. GROK xAI)

- A MOY utiliza exclusivamente o **Groq** (`GROQ_API_KEY` via `concurso-litellm`) em sua **modalidade gratuita**.
- A MOY **NÃO** utiliza o **Grok** da xAI e **NÃO** possui qualquer contratação ou integração com xAI.
- Auditoria no repositório `olivioia` (`backend/app` e `frontend/src`): **0 referências a `grok`**.

---

## 2. Inventário Técnico Comprovado no Ambiente (`misscat`)

### 2.1 Google Gemini
- **Modelos configurados (`ollama_client.py`, `litellm_config.yaml`):** `gemini-flash-lite-latest` (principal) e `gemini-3-flash-preview` (fallback).
- **Endpoint:** `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`.
- **Credencial:** `GEMINI_API_KEY` configurada em produção e staging (valores nunca expostos).
- **Modalidade / Custos:** Uso controlado com guardrails em homologação (`GEMINI_HOMOLOG_MAX_CALLS_PER_RUN=5`, `GEMINI_HOMOLOG_DAILY_CALL_CAP=50`); modalidade comercial (tier gratuito vs. faturado) deve ser confirmada na fatura oficial antes de assumir custo zero.
- **Restrição LGPD:** `ollama_client.py` bloqueia envio para Gemini quando `contains_pii=True`, roteando para Ollama local.

### 2.2 Groq (Modalidade Gratuita)
- **Modelos configurados (`litellm_config.yaml`):** `groq/qwen/qwen3.8-27b`, `groq/openai/gpt-oss-120b`, `groq/openai/gpt-oss-20b` (via alias `olivio-fast` e `olivio-groq` no `concurso-litellm`).
- **Credencial:** `GROQ_API_KEY` configurada em produção (via `concurso-litellm`).
- **Resiliência configurada no LiteLLM:** `routing_strategy: simple-shuffle`, `num_retries: 2`, `timeout: 25s`, `allowed_fails: 2`, `cooldown_time: 60s`.
- **Política obrigatória:** preservar modalidade gratuita; nunca migrar automaticamente para plano pago; nunca usar múltiplas contas/chaves para contornar rate limits; em indisponibilidade/HTTP 429, acionar apenas fallbacks autorizados (`cerebras` / `ollama` local).

### 2.3 Qwen (Modelos Locais) + Ollama (Runtime)
- **Runtime:** `concurso-ollama` (`ollama/ollama:latest`, container dedicado, status `Up 2 weeks (healthy)`). **Ollama é runtime de inferência, não modelo independente.**
- **Modelos instalados (`ollama list`):**
  1. `qwen2.5:1.5b` — `986 MB` (inferência leve / tarefas rápidas).
  2. `qwen2.5:7b-instruct-q4_K_M` — `4.7 GB` (quantização Q4_K_M, inferência local principal e privacidade PII).
  3. `bge-m3:latest` — `1.2 GB` (embeddings vetoriais para Qdrant).
- **Comprovação real de inferência (além do health check):**
  - Comando executado em `concurso-ollama`: `ollama run qwen2.5:1.5b "Responda exatamente com a palavra OK e nada mais."`
  - Resultado: **`OK`** em **`4.923 ms`** (cold load + inferência).
- **Limites operacionais:** `CONCURSO_OLLAMA_MAX_LOADED_MODELS` e semáforo em `ollama_client.py` evitam sobrecarga simultânea nos 23 GiB de RAM do servidor Dell OptiPlex.

### 2.4 Ferramentas NVIDIA Identificadas (Staging)
1. **Ferramenta NVIDIA 01 — NVIDIA Nemotron 3.5 Lightning 30B-A3B**
   - **Arquivo:** `backend/app/services/nvidia_lightning_client.py` (presente em `src-control-center` / `src-etapa5-rc`).
   - **Modelo oficial:** `nvidia/nemotron-3.5-lightning-30b-a3b`.
   - **Endpoint:** `https://integrate.api.nvidia.com/v1` (API remota, não local).
   - **Finalidade / Tarefas permitidas:** `summary` e `flashcards`.
   - **Barreiras:** exclusivo `ENVIRONMENT=staging` com `NVIDIA_LIGHTNING_STAGING_ENABLED=true`; bloqueia envio de dados com PII (apenas fontes oficiais públicas); testes unitários aprovados (`3/3 PASS`).
2. **Ferramenta NVIDIA 02 — NVIDIA Nemotron 3.5 Parse**
   - **Arquivo:** `backend/app/services/nvidia_parse_client.py` (branch piloto `feat/moy-nvidia-parse-staging-pilot`, SHA `089f17b`).
   - **Endpoint:** `https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse` (API remota, não generativa — extrator documental/OCR estruturado).
   - **Finalidade:** extração complementar/fallback de imagens PNG/JPEG de documentos oficiais públicos (editais/provas).
   - **Barreiras:** exclusivo `ENVIRONMENT=staging` com `NVIDIA_PARSE_STAGING_ENABLED=true`; bloqueia PII.

### 2.5 Outros Recursos Confirmados no Ambiente
- **Cerebras (via LiteLLM):** `cerebras/qwen-3.8-27b` (`CEREBRAS_API_KEY` configurada em produção).
- **Qdrant (`concurso-qdrant`, `moy-staging-qdrant`):** `qdrant/qdrant:v1.9.2` para busca vetorial com `bge-m3`.
- **MCP (`concurso-mcp`):** servidor MCP interno para ferramentas de agentes.

---

## 3. Matriz de Responsabilidades por Funcionalidade

| Funcionalidade MOY | Provedor / Modelo Principal | Runtime | Fallback Autorizado | Custo Direto | Estado Operacional |
|---|---|---|---|---|---|
| Interpretação de Editais / SSOT | Gemini (`gemini-flash-lite-latest`) + Parser determinístico | API Google / Local | Ollama (`qwen2.5:7b-instruct-q4_K_M`) | Conforme tier Gemini | Operacional |
| Extração Documental / OCR | PyPDF / Poppler / Tesseract PT-BR | Local | NVIDIA Nemotron 3.5 Parse (staging) | R$ 0,00 (local) / Piloto | Operacional (local) / Piloto (NVIDIA) |
| Embeddings / Busca Semântica | `bge-m3:latest` + Qdrant | `concurso-ollama` + `concurso-qdrant` | — | R$ 0,00 direto (infra própria) | Operacional |
| Resumos Pedagógicos & Flashcards | LiteLLM (`olivio-fast`: Groq free / Cerebras / Gemini) | LiteLLM / APIs | Ollama `qwen2.5:7b` / NVIDIA Lightning (staging) | R$ 0,00 (Groq free) | Operacional |
| Geração de Questões & Simulados | Gemini / LiteLLM (`olivio-fast`) | APIs / LiteLLM | Ollama `qwen2.5:7b-instruct-q4_K_M` | Conforme provedor | Operacional |
| Tutor Virtual / RAG / Agentes | LiteLLM / Gemini + Qdrant + MCP | APIs / Local | Ollama `qwen2.5:7b-instruct-q4_K_M` (obrigatório p/ PII) | Conforme provedor | Operacional |
| Hack de Banca / Raio-X da Banca | `banca_dna_engine.py` + Gemini / LiteLLM | APIs / Local | Ollama `qwen2.5:7b` | Conforme provedor | Operacional (integração total no M08 na Etapa 03) |
| Correção de Redação / Discursivas | Gemini / LiteLLM (`essays.py`) | APIs / Local | Ollama `qwen2.5:7b` | Conforme provedor | Operacional |
