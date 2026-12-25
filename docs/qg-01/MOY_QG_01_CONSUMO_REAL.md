# MOY_QG_01_CONSUMO_REAL.md

**Etapa:** MOY-QG-01 — Relatório de Consumo Real na Homologação (Sanitizado)
**Data:** 2026-12-25 | **Orçamento Provisório Autorizado:** 50 requisições / 100 questões.

## 1. Resumo Real Consolidado
| Métrica | Valor Real Observado | Observação |
|---|---:|---|
| Requisições via Gateway | **20** | 17 `/contagem` (0q) + 2 `/questoes` (7q) + 1 `/gabarito` (1q) |
| Questões entregues via Gateway | **8** | 3 COMPERVE + 4 FGV + 1 Gabarito FGV |
| Cache Hits locais (economia real) | **3+** | 1 `get_by_id`, 2 `/gabarito`, 1 seleção híbrida (3 questões) |
| Questões consumidas fora do Gateway | **11** | Reconciliadas automaticamente (`19 - 8 = 11`) |
| Saldo Oficial Mensal (`TESTE`) | **4.981 / 5.000** | 99,62% disponível |
| Saldo Oficial Diário (`TESTE`) | **481 / 500** | 96,20% disponível |
| Taxa de Sucesso / Latência Média | **100,0% / 856,6 ms** | 0 erros HTTP ou timeouts |
| Despesa adicional gerada | **R$ 0,00** | Nenhum plano adicional contratado |
