# MOY — CONSOLIDAÇÃO: INTEGRAÇÃO COM O MOY QUESTION GATEWAY (MOY-QG-01)

**Data:** 2026-12-25  
**Serviço Único Consumido:** `MoyQuestionGatewayService` (`backend/app/services/question_gateway/gateway_service.py` — branch `feat/moy-question-gateway-api-das-questoes`, container `moy-qg-backend-preview`)  
**Provedor Licenciado:** API das Questões — Plano Pro (R$ 39,90/mês — 50.000 requisições/mês — 20.000 questões/mês — cache máximo 30 dias)

---

## 1. Arquitetura Sem Duplicação (Motor Universal de Questões)

- **ZERO cliente duplicado:** O MOY Intelligence Engine e a Etapa 5-A.1 **não** implementam cliente HTTP próprio para `api.apidasquestoes.com.br`.
- A Etapa 5-A.1 já definiu a porta canônica `QuestionGatewayPort` em `backend/app/services/universal_question_engine.py`, que na branch de consolidação conecta diretamente ao `MoyQuestionGatewayService` da Etapa MOY-QG-01.
- Cache 30 dias (`external_question_cache`), controle dual de cotas (`question_provider_quota_cycles`), logs de auditoria (`question_provider_audit_logs`), mapeamento taxonômico (`taxonomy_provider_mappings`), sanitização e compliance de licença (`license_guard.py`) permanecem **100% centralizados no MOY Question Gateway**.

---

## 2. Evidência Real do Provedor (`MoyQuestionGatewayService.get_provider_dashboard`)

Consultado diretamente no container `moy-qg-backend-preview` em 2026-12-25:

| Dimensão | Valor Real Observado |
|---|---|
| **Credencial (`API_DAS_QUESTOES_API_KEY`)** | `configured: true`, `backend_only: true` (ausente de frontend, git e logs) |
| **Conectividade** | `status: healthy`, `last_latency_ms: 220`, `circuit_breaker_state: closed`, `success_rate_pct: 100.0%` |
| **Status Contratual** | `contracted_plan: PRO` (R$ 39,90/mês) / `official_recognized_plan: TESTE` (período experimental de 7 dias com transição automática para PRO sem alteração de código) |
| **Limites Operacionais Efetivos** | Regra mais restritiva ativa: `50.000 req/mês`, `5.000 questões/mês` (trial) → `20.000` (PRO), `500 questões/dia`, orçamento de homologação `250 req / 200 questões` |
| **Consumo Real Registrado** | `requests_used: 31` (de 250 homolog / 50.000 mês), `questions_delivered: 12` (de 200 homolog / 5.000 trial), `cache_hits: 4`, `questions_remaining (header oficial): 4.977` |
| **Compliance de Licença** | `max_cache_days: 30`, `allows_permanent_storage: false`, `allows_permanent_embeddings: false`, `allows_ai_training_or_finetuning: false`, `allows_commercial_display: true`, `compliant: true` |

---

## 3. Segurança de Credenciais Entre Ambientes

- `API_DAS_QUESTOES_API_KEY` está configurada exclusivamente no backend do preview QG-01 (`moy-qg-backend-preview`).
- No container `moy-backend-journey-preview` (IE-01-A), a chave permanece não configurada (`False`) até a consolidação unificada das 4 frentes, evitando duplicação de segredos.
- No futuro container consolidado, a variável deve ser injetada apenas via arquivo de ambiente protegido no servidor (`chmod 600`), jamais em prompts, relatórios ou commits.
