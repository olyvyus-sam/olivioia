# MOY_MCP_20 — Testes Automatizados, Jornada E2E e Homologação Visual Playwright

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider`  
**Data da Homologação:** 2026-12-27 (America/Recife)  

---

## 1. Suítes Automatizadas e Banco Real PostgreSQL 16

- `tests/test_moy_mcp_gateway.py`: **27/27 PASSED** (SSRF, DNS rebinding, PII LGPD, prompt injection, XSS, redirect 302, JSON truncado, resposta vazia, HTTP 429, HTTP 503 + circuit breaker, tool removal/schema drift, rate limit, diferenciação de retificações).
- Suíte combinada (`test_moy_mcp_gateway.py` + `test_moy_commercial_pricing_contract.py` + `test_question_gateway.py`): **50/50 PASSED** em `2.97s`.
- Migração Alembic `022_moy_mcp_gateway` em PostgreSQL 16 real (`moy_mcp_homolog_isolated`): `001` → `022 (head)` → `downgrade 021_b5_contracts_parity` → `upgrade head`: **100% PASSED**.
- Frontend TypeScript (`tsc --noEmit`) e builds Docker sequenciais (`moy-mcp-backend-preview:homolog` e `moy-mcp-frontend-preview:homolog`): **0 erros**.

## 2. Defeitos Reais Detectados e Corrigidos Durante a Homologação Funcional

1. `backend/app/services/moy_mcp/access_policy.py`: `SecurityPolicyViolation` herdava de `ValueError` e era capturada pelo `except ValueError` de `ipaddress.ip_address()` — corrigido para herdar diretamente de `Exception`.
2. `backend/app/api/v1/endpoints/moy_mcp.py`: `start_journey_from_opportunity` passava `notice_url` inexistente no modelo `Exam` — corrigido.
3. `backend/app/api/v1/endpoints/moy_mcp.py`: registros `AdminAuditLog` exigiam `admin_email` NOT NULL — corrigido em todos os 4 endpoints administrativos.
4. `frontend/src/app/(dashboard)/concursos/page.tsx`: `<MoyMcpRadar />` havia sido inserido dentro de sub-callback de modal em vez do container raiz — detectado pelo Playwright, corrigido e reconstruído.

## 3. Homologação Visual e Funcional Playwright (5 Viewports — Preview Isolado)

Evidências persistidas em `/home/olyvyus/moy/staging/moy_mcp_01_pw_evidence/` (`pw_homolog_report.json` + screenshots):
- **Fluxo Estudante (`/login` → `/dashboard` → `/concursos`):** login `200`, Dashboard carregado, Radar PCI carregado com contagem parcial (`Exibindo X de Y`), abas *Por Cargo*, *Por Cidade/UF* (estado vazio honesto João Pessoa/PB), *Por Órgão/Termo*, *Provas Anteriores* (UFRN real com links PCI) e *Salvos* (UFCA `298553` persistido).
- **Fluxo Administrativo (`/gestao/fontes-mcp`):** login admin `200`, desafio real **MFA/TOTP** superado, página carregada com métricas reais, botões reais **Testar Conexão** (`Conexão validada para pci_concursos`) e **Descobrir Ferramentas** (`Descoberta concluída`) validados.
- **Viewports (10/10 aprovados, `overflowPx: 0`):** `1920×1080`, `1366×768`, `1024×768`, `768×1024` e `390×844` tanto em `/concursos` quanto em `/gestao/fontes-mcp`.
- **Erros críticos de JavaScript:** `0` (`pageErrors: []`, `criticalConsoleErrors: []`).
