# MOY_GESTAO_ETAPA_01A_MANUTENCAO.md

**Projeto:** MOY Control Center (`https://moy.ia.br/gestao`)  
**Etapa:** ETAPA 01-A — Central de Controle Independente do Modo de Manutenção (Requisito P0)

---

## 1. Escopos Independentes Implementados (`maintenance_scopes`)

1. `landing_page` — **Landing Page Institucional (`https://moy.ia.br`)** *(Botão exclusivo P0 em destaque na Visão Executiva)*.
2. `student_area` — Área do Estudante.
3. `new_signups` — Novos Cadastros.
4. `subscriptions` — Contratação de Assinaturas.
5. `feature_tutor` — Tutor Virtual (IA).
6. `feature_question_gen` — Geração de Questões (IA).
7. `feature_simulated_exams` — Simulados Cronometrados.
8. `feature_notice_pipeline` — Processamento de Editais.
9. `feature_payments` — Pagamentos / Checkout.
10. `global_system` — Sistema Geral (exige `confirm_global=true` e permissão `maintenance:global`).

## 2. Regras de Precedência Documentadas (Seção 9.6)

- Cada escopo possui estado persistente independente (`enabled`, `scheduled_start_at`, `scheduled_end_at`, `estimated_return_at`).
- Ordem de avaliação no servidor (`MaintenanceEnforcementMiddleware` + `frontend/src/middleware.ts`):
  1. **Bypass inviolável:** `/gestao*`, `/api/v1/auth/admin*`, `/api/v1/admin*`, `/api/v1/health*`, `/api/v1/subscriptions/webhooks/*` **nunca** são bloqueados.
  2. `global_system` tem precedência sobre escopos específicos enquanto ativo.
  3. **Desativar `global_system` NUNCA desativa automaticamente `landing_page` ou qualquer escopo específico que esteja ativo ou em janela agendada** (comprovado em `test_etapa01a_simultaneous_precedence_and_active_schedule`).
  4. Quando **apenas `landing_page`** está ativo, a API de estudantes, sessões autenticadas, `/login`, `/dashboard`, simulados, Tutor Virtual, IA, assinaturas vigentes, webhooks financeiros e `/gestao` operam 100% normalmente.

## 3. Agendamento e Fuso Horário (Seção 9.7)

- Armazenamento inequívoco em UTC (`TIMESTAMP WITH TIME ZONE` no PostgreSQL).
- Apresentação administrativa em `America/Recife` (`pt-BR`).
- Avaliação automática no servidor a cada requisição (com cache Redis invalidado ativamente em toda mutação): janelas agendadas entram em vigor e expiram automaticamente mesmo após logout de todos os administradores ou reinicialização dos containers.
- Cancelamento explícito via `POST /api/v1/admin/maintenance/{scope_key}/cancel-schedule` com justificativa obrigatória e registro em `maintenance_history` + `admin_audit_logs`.
