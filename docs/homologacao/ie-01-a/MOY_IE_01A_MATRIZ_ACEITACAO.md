# MOY IE-01-A — Matriz dos 26 Critérios de Aceitação

| # | Critério | Status | Evidência |
| :-: | :--- | :---: | :--- |
| 1 | Protocolo permanente operacional | APROVADO | `moy_intelligence_engine.py`, `autonomous_hack_pipeline.py` |
| 2 | Caso UFRN preservado (32/30/4/6/5/8/19/8) | APROVADO | Consulta SQL em `moy_journey_staging_db` |
| 3 | Generalização positiva demonstrada | APROVADO | CPNU 2 / ENAP 114/2025 (FGV) |
| 4 | Outro concurso real processado autonomamente | APROVADO | `exam_id=50ba7864-a278-4032-a55e-3f68bb86fdd1` |
| 5 | Questões inéditas realmente geradas | APROVADO | 2 UFRN + 2 CPNU 2 (Gemini + BGE-M3 dedup) |
| 6 | Validação conceitual comprovada | APROVADO | Revisor independente Groq (5 dimensões + fail-closed) |
| 7 | Validação matemática comprovada | APROVADO | 30/30 combinatórias $2^n$ + embaralhamento |
| 8 | Proveniência documental correta | APROVADO | Cadeia de 6 estados sem promover upload/hash a oficial |
| 9 | Integração SSOT comprovada | APROVADO | `evidence_excerpt`, `discipline_id`, `topic_id` no snapshot |
| 10 | Simulado dentro da sessão corrigido | APROVADO | `study_sessions.py` + `StudyPlanItem` com escopo SSOT |
| 11 | Raio-X da Banca funcionando | APROVADO | Playwright E2E + alternância UFRN/CPNU 2 |
| 12 | Tutor Virtual fundamentado funcionando | APROVADO | Playwright E2E (`GAP_PAUGAM_CAPS_4_20`) |
| 13 | Caderno de Erros funcionando | APROVADO | Pytest + API 24h/72h/7d + motivo do aluno |
| 14 | Prova Didática funcionando | APROVADO | Playwright E2E (6 temas, rubrica 1+6+1+2, timer persistido) |
| 15 | Persistência comprovada | APROVADO | Reload em Simulado + Prova Didática + PostgreSQL |
| 16 | Groq gratuito integrado | APROVADO | `olivio-groq` HTTP 200 (`561 ms`) + circuit breaker 429 |
| 17 | Grok removido do inventário operacional | APROVADO | Ausente na API, UI (Playwright) e pytest |
| 18 | Integrações NVIDIA identificadas e testadas | APROVADO | Nemotron 3.5 Lightning (`200`) + Nemotron 3.5 Parse (`405` GET) |
| 19 | Orquestração real comprovada | APROVADO | Gemini → Groq → NVIDIA → Ollama/Qwen + BGE-M3 |
| 20 | Playwright E2E aprovado | APROVADO | Chromium 136: controle negativo (`exit 1`) + 15/15 + 5/5 viewports |
| 21 | Isolamento comprovado | APROVADO | Cross-user `404`, CPNU 2 sem dados UFRN, DB isolado |
| 22 | Segurança comprovada no escopo testado | APROVADO | `403` ADMIN-only, SSRF bloqueado, gabarito protegido |
| 23 | Compatibilidade de migrações comprovada | APROVADO | `015 → 016 → 015 → 016` sem conflito entre branches |
| 24 | Ausência de regressões impeditivas | APROVADO | 48/48 pytest + `tsc` + `next build` |
| 25 | Ausência de não conformidades críticas/altas | APROVADO | 0 críticas / 0 altas |
| 26 | Produção preservada | APROVADO | Containers `concurso-*` intactos (`Up 2 weeks`) |
