# MOY_QG_01_CONTROL_CENTER.md

**Etapa:** MOY-QG-01 — Integração com o MOY Control Center (`https://moy.ia.br/gestao`)

## 1. Módulo e Rota Implementados
- **Localização:** `Acervo & Conhecimento → Provedores de Questões` (`/gestao/provedores-questoes`)
- **Componentes:** `frontend/src/components/admin/question-providers-panel.tsx`, `frontend/src/lib/question-gateway-api.ts`, `frontend/src/app/(admin)/gestao/provedores-questoes/page.tsx`.
- **Backend real:** `GET /api/v1/question-gateway/admin/providers`, `POST .../test-connection`, `PATCH .../config`, `POST .../cache/purge`, `GET /admin/audit-logs`.

## 2. Informações Contratuais, Operacionais e Financeiras Reais Exibidas
- **Contratuais:** Fornecedor (`API das Questões`), Plano contratado (`PRO`), Plano atualmente ativo (`TESTE`), Situação (`período experimental`), Mensalidade contratada (`R$ 39,90` / `R$ 478,80` anual), Data da última sincronização real, Histórico de transição de planos (`null -> TESTE`).
- **Operacionais:** Cota diária efetiva (`500`), Saldo diário (`481`), Cota mensal efetiva (`5.000`), Saldo mensal (`4.981`), Reconciliação (`Gateway: 8 · Fora Gateway: 11`), Cabeçalhos ausentes marcados explicitamente como `nao_disponibilizada_pelo_fornecedor`, Latência média (`856,6 ms`), Taxa de sucesso (`100%`), Cache 30d (`7` válidas, `0` expiradas).
- **Financeiras:** Despesa prevista `R$ 39,90`; Despesa paga `null` (`payment_recorded: false` — nunca fabrica pagamento sem comprovante).
