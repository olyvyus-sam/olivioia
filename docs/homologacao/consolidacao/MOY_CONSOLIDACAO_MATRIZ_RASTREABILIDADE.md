# MOY — CONSOLIDAÇÃO: MATRIZ INTEGRADA DE RASTREABILIDADE (4 FRENTES)

**Data:** 2026-12-25  
**Frentes Coordenadas:** (1) Etapa 5-A.1 · (2) MOY Control Center · (3) MOY Intelligence Engine (IE-01-A) · (4) MOY Question Gateway (QG-01)

---

## Matriz Requisito → Frente → Implementação → Evidência → Estado

| # | Requisito da Diretriz | Frente Responsável | Implementação / Artefato | Evidência Verificada | Estado | Pendência / Responsável |
|---|---|---|---|---|---|---|
| 1 | Preservação integral IE-01-A e produção | IE-01-A | Commits `4226ae0`, `d02e1ed`, `30c46be`; `http://100.79.16.96:3062`; `concurso-*` | `git merge-base --is-ancestor` + `docker ps` + HTTP 200 | **APROVADO** | Nenhuma |
| 2 | Abertura do Draft PR IE-01-A | IE-01-A | `MOY_CONSOLIDACAO_IE_01A.md` | `gh` e token GitHub ausentes no ambiente (SSH only) | **BLOQUEIO DE CREDENCIAL** | Proprietário abrir via link manual fornecido (não tratado como PR aberto) |
| 3 | Proveniência documental unificada (sem `upload://` oficial) | Etapa 5-A.1 + IE-01-A | `015b_formal_document_provenance_triggers.py` + `document_provenance.py` + `autonomous_hack_pipeline.py` | Trigger `trg_documents_no_upload_official` verificado no PostgreSQL | **PRONTO P/ MERGE NA BRANCH DE INTEGRAÇÃO** | Unificar import em `autonomous_hack_pipeline.py` na branch temporária |
| 4 | Consolidação SSOT (`discipline_id`/`topic_id` + simulado de sessão) | Etapa 5-A.1 + IE-01-A | Commit `c977ee1` + `6542fd0` + `study_sessions.py` | Cadeia SSOT completa + 0 backfill em produção | **PRONTO P/ INTEGRAÇÃO** | Reexecutar E2E integrado na branch temporária |
| 5 | Integração Question Gateway sem duplicação | MOY-QG-01 + Etapa 5-A.1 | `MoyQuestionGatewayService` (`moy-qg-backend-preview`) + `QuestionGatewayPort` (`universal_question_engine.py`) | Dashboard real: `healthy`, `220 ms`, `31 req / 12 questões`, `compliant=true` | **APROVADO EM PREVIEW QG-01** | Conectar adapter único na branch de consolidação |
| 6 | Cobertura real CPNU 2 (FGV / Regulação) | IE-01-A + MOY-QG-01 | `MOY_CONSOLIDACAO_HACK_CPNU2.md` | `count_questions`: 59 CNU/FGV 2025 + 27.531 FGV regulação (0 questões da cota) | **APROVADO COM LACUNA HONESTA** | Filtrar 59 questões por Bloco 9 antes de encerrar `GAP_HISTORICAL_PAPERS_PENDING` |
| 7 | Cobertura real UFRN (151/2026) | IE-01-A + MOY-QG-01 | `MOY_CONSOLIDACAO_HACK_UFRN.md` | `count_questions`: 0 COMPERVE/Sociologia; 117 COMPERVE gerais; 224 Sociologia geral | **APROVADO** | Manter bibliografia oficial e 5 lacunas preservadas |
| 8 | Auditoria conceitual das 30 questões UFRN | IE-01-A | `ufrn_30_audit_evidence.json` | 30/30 structural, 30/30 math, 30/30 documentary, 30/30 conceptual (Groq free) | **APROVADO COM NOTA PEDAGÓGICA** | Re-rodar prompt pedagógico incluindo `correct_subset_label` se desejado |
| 9 | Homologação real Qwen 7B, NVIDIA Lightning, Groq, NVIDIA Parse | IE-01-A | `MOY_CONSOLIDACAO_INVENTARIO_IA.md` | Qwen 7B OK (`75s`), NVIDIA Lightning OK (`11.5s`), Groq OK; **NVIDIA Parse timeout `90.6s`** | **PARCIAL (NVIDIA PARSE TIMEOUT)** | Manter NVIDIA Parse em fallback local seguro até diagnóstico do endpoint NIM |
| 10 | Compatibilidade de migrações (`015b`, `016` IE, `016` CC, `017` QG) | 4 Frentes | `MOY_CONSOLIDACAO_MIGRACOES.md` | Teste real em `moy_consolidation_mig_test`: `015→015b→016→017→018`, downgrade `015`, re-upgrade `018`, 56 tabelas, `exit=0` | **APROVADO EM BANCO DESCARTÁVEL** | Aplicar linearização `018` para Control Center na branch temporária |
| 11 | Isolamento de serviços compartilhados | Infraestrutura | `MOY_CONSOLIDACAO_ISOLAMENTO.md` | Plano de dados 100% isolado; `concurso-ollama`/`litellm` dentro dos caps; produção intocada | **APROVADO COM RECOMENDAÇÃO L3** | Criar rede `moy-ai-shared-net` em janela de manutenção futura |
| 12 | Regressão backend + Playwright E2E | IE-01-A | `test_moy_intelligence_engine.py` + Playwright Chromium 136 | 15/15 Playwright + 5 viewports + suíte backend PostgreSQL (29/29 válidos; 2 legados `test_board_intelligence.py` pré-existentes) | **APROVADO** | Reexecutar suíte completa após criação da branch temporária de consolidação |
