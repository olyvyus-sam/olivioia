# MOY_MCP_24 — Parecer Final e Matriz de Aceitação

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

| Dimensão | Classificação | Evidência | Pendência |
|---|---|---|---|
| Independência do MCP | CONCLUÍDO E HOMOLOGADO | `MOY_MCP_LEGACY_FALLBACK_ENABLED=False`; zero chamadas a `concurso-mcp` | — |
| PCI como fonte primária | CONCLUÍDO E HOMOLOGADO | `pci_concursos` priority=10; handshake `2025-06-18` (`396.8 ms`) | — |
| Autorização comercial | CONCLUÍDO E HOMOLOGADO | `PCI_AUTHORIZATION_SCOPE` + `MOY_MCP_02_AUTORIZACAO_PCI.md` | Manter documento formal do proprietário arquivado fora do Git |
| Ferramentas MCP | CONCLUÍDO E HOMOLOGADO | 5/5 ferramentas descobertas e executadas ao vivo (`schema_drift=false`) | — |
| Radar de concursos | IMPLEMENTADO, AGUARDANDO TESTES | `MoyMcpRadar` integrado + `tsc --noEmit` OK + API live OK | Homologação visual Playwright 5 viewports em preview |
| Editais | CONCLUÍDO E HOMOLOGADO | Proveniência rigorosa + ponte `start-journey` para SSOT | — |
| Retificações | CONCLUÍDO E HOMOLOGADO | Hash diff + `moy_mcp_rectification_events` + `auto_applied_to_schedule=False` | — |
| Provas anteriores | CONCLUÍDO E HOMOLOGADO | UFRN (1.735) e FGV (4.505) via `pesquisar_provas`; sem PDF/gabarito fabricado | — |
| API das Questões | CONCLUÍDO E HOMOLOGADO | Preservada no Question Gateway; testes QG 100% PASS | — |
| SSOT | CONCLUÍDO E HOMOLOGADO | Triggers `015b`/`015c` e cadeia Alembic 001→022 íntegros em PG16 | — |
| Intelligence Engine | CONCLUÍDO E HOMOLOGADO | Integração de descoberta preservando protocolo Hack de Banca | — |
| Universal Question Engine | CONCLUÍDO E HOMOLOGADO | Motor único preservado sem duplicação | — |
| Dashboard | IMPLEMENTADO, AGUARDANDO TESTES | Integrado em `(dashboard)/concursos/page.tsx` com paleta oficial MOY | Playwright 5 viewports em preview |
| Control Center | IMPLEMENTADO, AGUARDANDO TESTES | `/gestao/fontes-mcp` com `fetchAdminApi` + ações reais + `TSC_OK` | Playwright 5 viewports em preview |
| Segurança | CONCLUÍDO E HOMOLOGADO | 27/27 testes adversariais (SSRF, PII, prompt injection, 302, allowlist) PASS | — |
| Resiliência | CONCLUÍDO E HOMOLOGADO | Circuit breaker, rate limit, retry limitado e health isolado comprovados | — |
| Infraestrutura | CONCLUÍDO E HOMOLOGADO | 0 containers extras; 52 containers estáveis; 11 GiB RAM livre no `misscat` | — |
| Olivio AI preservada | CONCLUÍDO E HOMOLOGADO | Zero modificações em `concurso-*` ou `olivio.com.br` | — |
| Estratégia comercial preservada | CONCLUÍDO E HOMOLOGADO | `test_moy_commercial_pricing_contract.py` 100% PASS | — |
| Aptidão para publicação | AGUARDANDO AUTORIZAÇÃO | Backend/DB/Testes/Docs prontos na branch `feat/moy-mcp-pci-primary-provider` | Executar Playwright 5 viewports em preview + autorização expressa de go-live |
