# MOY IE-01-A — Matriz de Integração Transversal e Contrato Control Center

| Funcionalidade | Serviço / Endpoint | Persistência | Estado |
| :--- | :--- | :--- | :--- |
| Raio-X da Banca (`/inteligencia-banca`) | `/api/v1/intelligence/profile`, `/contests` | `moy_contest_intelligence_profiles`, `moy_historical_question_analyses`, `moy_transposition_matrix`, `moy_trap_map`, `moy_study_priorities` | Validado em Playwright E2E |
| Simulados Combinatórios (`/simulados/combinatorio`) | `/api/v1/intelligence/simulations/*` | `simulated_exams`, `simulated_exam_attempts`, `question_attempts` | Validado em Playwright E2E |
| Prova Didática (`/prova-didatica`) | `/api/v1/intelligence/didactic/*` | `moy_didactic_themes`, `moy_didactic_rehearsals` | Validado em Playwright E2E |
| Tutor Virtual Fundamentado | `/api/v1/intelligence/tutor/query` | `moy_bibliography_sources`, `moy_documentary_gaps` | Validado em Playwright E2E |
| Caderno de Erros & Revisões 24h/72h/7d | `/api/v1/intelligence/error-notebook*` | `moy_error_notebook_entries` | Validado em Pytest + API |
| Plano de Estudos 4 Ciclos + Sessões SSOT | `/api/v1/intelligence/study-plan/4-cycles` + `study_sessions.py` | `study_plans`, `study_plan_items`, `exam_ssot_snapshots` | Validado em Pytest |
| Contrato MOY Control Center (Admin) | `GET /api/v1/intelligence/control-center/summary` | Leitura consolidada das tabelas `moy_*` e `questions` | Validado (`403` estudante, `200` admin) |
