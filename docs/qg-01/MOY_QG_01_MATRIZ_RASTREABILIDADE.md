# MOY_QG_01_MATRIZ_RASTREABILIDADE.md

**Etapa:** MOY-QG-01 — Matriz de Rastreabilidade (Seções 1–34 → Código → Evidência)

| Requisito | Artefato / Código Implementado | Evidência Verificada | Status |
|---|---|---|---|
| Auditoria API & OpenAPI (S4) | `MOY_QG_01_AUDITORIA_API.md` | OpenAPI 3.1.0 + 473 bancas + 183 matérias | Concluído |
| Segurança da Chave (S5, S28) | `config.py`, `sanitizer.py`, `set_api_das_questoes_staging_key.sh` | `chmod 600`, 0 vazamentos em JSON/DOM, RBAC 401/403 | Concluído |
| Licenciamento Cláusulas 1–7 (S6, S13, S27) | `license_guard.py`, `017_moy_question_gateway.py` | `ck_eqc_max_30d_ttl` bloqueia >30d, purge + ID-only ok | Concluído |
| MOY Question Gateway Agnóstico (S7–S10) | `backend/app/services/question_gateway/*` | 16 rotas REST, formatos 4/5/8/16/CE/combinatória | Concluído |
| Cotas Duais + Diária + Transição `TESTE->PRO` (S11–S12) | `quota_manager.py`, `gateway_service.py` | Reconciliação real (`4981/5000`, `481/500`, `externo=11`) | Concluído |
| SSOT, IE Hack de Banca & Sessões (S14–S18) | `taxonomy_mapper.py`, `selection_engine.py`, `study_sessions.py`, `moy_intelligence_engine.py` | FGV Hack de Banca + seleção híbrida + UFRN 8-alt | Concluído |
| Questões Autorais (S19) | `authorial_question_sync_registry`, `/admin/authorial/*` | Bloqueio HTTP 403 a questões privadas de estudante | Concluído |
| Control Center & Financeiro (S23–S24) | `/gestao/provedores-questoes`, `question-providers-panel.tsx` | Playwright Chromium validado (`all_passed: true`) | Concluído |
| Cobertura UFRN & Generalização (S25–S26) | `qg01_real_homologation_evidence.json` | UFRN=0 CS/Soc (lacuna honesta), FGV=4+gabarito ok | Concluído |
