# MOY_MCP_03 — Arquitetura do MOY MCP Intelligence Gateway

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

## 1. Decisão de Implantação (Seção 18)

- **Alternativa escolhida:** **Alternativa A — Cliente MCP canônico integrado ao backend (`backend/app/services/moy_mcp/`)**.
- **Justificativa técnica:**
  - `https://mcp.pciconcursos.com.br/mcp` opera sobre Streamable HTTP JSON-RPC 2.0 (`protocolVersion: 2025-06-18`) remoto e stateless.
  - Evita criar um 53º container no `misscat`, preservando RAM/PIDs e não duplicando PostgreSQL, Redis, Qdrant, Ollama ou LiteLLM.
  - Garante 100% de independência em relação ao container legado `concurso-mcp` da Olivio AI.

## 2. Camadas Implementadas

- **Backend (`backend/app/services/moy_mcp/`):**
  - `client.py` (Streamable HTTP JSON-RPC 2.0, TLS estrito, anti-redirect, limite 2 MiB)
  - `access_policy.py` (SSRF, DNS rebinding, allowlist de hosts/ferramentas, LGPD PII filter, anti-prompt-injection)
  - `rate_limiter.py` (janela deslizante por provedor + coalescência in-flight + cache TTL)
  - `circuit_breaker.py` (`CLOSED` / `OPEN` / `HALF_OPEN` independente por provedor)
  - `normalizer.py` (Objeto Canônico de Concurso + normalizador honesto de provas)
  - `provenance.py` (estados epistemológicos/documentais + hash SHA-256 + detector de retificações)
  - `adapters/pci_concursos.py` e `adapters/official_sources.py`
  - `registry.py`, `orchestrator.py`, `health.py`, `metrics.py`, `gateway.py`
- **Persistência (`backend/app/models/moy_mcp.py` + Alembic `022_moy_mcp_gateway`):** 5 tabelas canônicas.
- **API REST (`backend/app/api/v1/endpoints/moy_mcp.py`):** `/api/v1/moy-mcp/*` (Estudante + Admin RBAC).
- **Frontend:** `MoyMcpRadar` em `(dashboard)/concursos/page.tsx` + Control Center `/gestao/fontes-mcp`.
