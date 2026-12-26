# MOY_QG_01_COBERTURA_UFRN.md

**Etapa:** MOY-QG-01 — Auditoria Real de Cobertura UFRN (Edital 151/2026-PROGESP)
**Data:** 2026-12-25 | **Cota de questões gasta nas contagens:** `0` (via `/questoes/contagem`) + `3` (amostra estrutural COMPERVE).

## 1. Resultados Reais Verificados na API das Questões
| Recorte Consultado | Filtros Reais | Total Retornado | Classificação |
|---|---|---:|---|
| COMPERVE (UFRN) — Geral | `bancaId=149&anulada=false` | **115** | Evidência histórica (áreas diversas: Saúde 20, Português 20, Adm Geral 15, RLM 15, Dir. Const. 14, Info 7, Arquivologia 5) |
| Instituição UFRN — Geral | `instituicaoId=4910&anulada=false` | **46** | Evidência histórica (Adm Geral 15, RLM 8, Arquivologia 5, Adm Mat 4, AFO 3, Dir. Const. 3) |
| **COMPERVE + Ciências Sociais / Sociologia** | `bancaId=149&materiaId=50,189&anulada=false` | **0** | **LACUNA DOCUMENTADA** |
| **UFRN + Ciências Sociais / Sociologia** | `instituicaoId=4910&materiaId=50,189&anulada=false` | **0** | **LACUNA DOCUMENTADA** |
| Ciências Sociais (todas as bancas) | `materiaId=50&anulada=false` | **224** | Aproximada / Referência externa (não substitutiva) |
| Sociologia (Ciências Sociais — todas as bancas) | `materiaId=189&anulada=false` | **58** | Aproximada / Referência externa (não substitutiva) |

## 2. Conclusão Pedagógica e Preservação UFRN
- A API das Questões **não possui** cadernos históricos de Professor Substituto em Ciências Sociais/Sociologia da UFRN/COMPERVE (`0` correspondências exatas).
- O MOY Question Gateway classifica honestamente a cobertura como **`lacuna`**, **não substitui** a bibliografia oficial do Edital 151/2026-PROGESP por questões genéricas e **preserva integralmente** a Operação Hack de Banca e a arquitetura combinatória de 8/16 alternativas da UFRN (`provider_status: skipped_moy_exclusive_format`).
