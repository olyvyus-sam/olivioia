# MOY_MCP_06 — Catálogo Dinâmico de Ferramentas PCI Concursos

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)  
**Etapa:** MOY-MCP-01 — MOY MCP Intelligence Gateway  
**Branch:** `feat/moy-mcp-pci-primary-provider` (base `b687804`)  
**Data da Evidência:** 2026-12-27 (America/Recife)  
**Provedor Primário:** PCI Concursos (`https://mcp.pciconcursos.com.br/mcp`)  

---

Descoberta dinâmica real executada via `tools/list` em `2026-12-27` (`latency_ms: 371.7 ms`, `schema_drift_detected: false`):

| Ferramenta | Parâmetros Validados | Homologação Real (`2026-12-27`) |
|---|---|---|
| `listar_concursos` | `regiao?`, `professores?` | `30` retornados de `81` encontrados (`nordeste`, `professores=true`) |
| `pesquisar_concursos` | `termo` (obrig.), `uf?` | `0` para `UFRN` e `CPNU` (`LACUNA_COBERTURA_PROVEDOR` registrada) |
| `buscar_por_cargo` | `cargo` (obrig.), `uf?` | `11` concursos únicos para `professor`/`docente` + `uf=rn` |
| `buscar_por_cidade` | `uf` (obrig.), `cidade` (obrig.) | João Pessoa/PB (0), Campina Grande/PB (5), Garanhuns/PE (1), Recife/PE (2), Natal/RN (2) |
| `pesquisar_provas` | `termo` (obrig.) | UFRN: `50`/`1.735`; FGV: `50`/`4.505` |

Qualquer ferramenta nova publicada pelo servidor fica bloqueada até aprovação explícita (`tools_new_pending_approval`); qualquer remoção dispara `schema_drift_detected=true` preservando as demais ferramentas.
