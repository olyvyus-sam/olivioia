# MOY_MCP_01 — Auditoria Inicial e Reconhecimento do Ecossistema

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

## 1. Estado Real do Repositório e Worktrees (`misscat`)

- **Base consolidada vigente:** branch `fix/prod-webhook-devmode-guard` (`b687804`, 1 commit acima de `origin/main` `1451ebc`).
- **Worktree isolado criado para esta entrega:** `/home/olyvyus/moy/staging/src-moy-mcp` na branch `feat/moy-mcp-pci-primary-provider`.
- **Atividades paralelas preservadas:** 92 processos `codex` ativos, `src-commercial-landing-p0` (`4079a3a`), `src-control-center` (`6befeeb`), `moy-prod-*`, `moy-rc-*` e toda a stack Olivio AI (`concurso-*`) preservados sem interrupção.

## 2. Diagnóstico da Dependência MCP Legada (Seção 9)

A auditoria direta do código vigente em `b687804` comprovou:
1. `backend/app/core/config.py` possuía `CONCURSO_MCP_URL = "http://concurso-mcp:8080"`.
2. `backend/app/api/v1/endpoints/health.py` consultava `GET http://concurso-mcp:8080/health` diretamente.
3. `backend/app/services/mcp_client.py` tentava `POST http://concurso-mcp:8080/mcp` com JSON-RPC sem handshake MCP `initialize`, gerando `ConnectError` em redes isoladas da Olivio AI (`moy-network`).
4. `moy-prod-backend` ainda compartilhava `concurso-network` com `concurso-mcp`.

## 3. Estratégia de Desacoplamento Exclusivo da MOY

- Introduzida flag `MOY_MCP_LEGACY_FALLBACK_ENABLED=False` (padrão MOY).
- `mcp_client.py` executa as ferramentas nativas locais da MOY sem jamais conectar a `concurso-mcp`.
- `health.py` separa saúde local da aplicação (`api`, `database`, `redis`, `qdrant`, `ollama`) da saúde do provedor MCP externo (`moy_mcp_pci`).
- Nenhuma alteração foi realizada no container `concurso-mcp` ou na Olivio AI (`olivio.com.br`).
