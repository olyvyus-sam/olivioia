# MOY_QG_01_CONTROLE_COTAS.md

**Etapa:** MOY-QG-01 — Controle Independente de Cotas e Transição Automática de Planos

## 1. Condições Contratadas vs Operacionais Atuais
- **Condições Contratadas (Plano PRO):** R$ 39,90/mês | 50.000 req/mês | 20.000 questões/mês | 120 req/min.
- **Período Experimental Ativo (`x-plano: TESTE` — 7 dias iniciais):** 500 questões/dia | 5.000 questões/mês | transição automática para `PRO` ao término dos 7 dias.
- **Regra Operacional Aplicada:** O Gateway impõe sempre **a condição mais restritiva** entre contrato, cabeçalhos oficiais diários/mensais e orçamento provisório de homologação.

## 2. Transição Automática `TESTE -> PRO` (Zero Downtime)
Implementada em `quota_manager.py` e `gateway_service.py`:
- A cada resposta autenticada, lê dinamicamente `X-Plano`, `X-Quota-Questoes-Limite`, `X-Quota-Questoes-Restantes`, `X-Quota-Questoes-Dia-Limite`, `X-Quota-Questoes-Dia-Restantes`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`.
- Ao detectar mudança de `TESTE` para `PRO`, atualiza limites efetivos e registra evento em `plan_transition_history` **sem alteração de código, sem rebuild de frontend, sem deploy, sem reinício de container e sem duplicação de contadores**.

## 3. Reconciliação de Chamadas Externas ao Gateway
- `gateway_questions_delivered`: **8**
- `official_monthly_questions_used`: **19** (`5000 - 4981`)
- `external_untracked_questions`: **11** (chamadas diretas de validação feitas fora do Gateway automaticamente reconciliadas).
