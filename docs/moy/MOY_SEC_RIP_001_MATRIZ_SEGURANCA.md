# MOY-SEC-RIP-001 — Matriz de segurança (12 requisitos)

Legenda: **Corrigido** = alteração em commit local; **Testado** = evidência reproduzível executada; **Aprovado** = aceite independente (não declarado pelo executor).

| # | Requisito | Corrigido | Testado / evidência | Aprovado / risco residual |
|---|---|---|---|---|
| 1 | Isolamento pedagógico entre contas | Sim — `content_access.py` e consumidores (commits `ecf027d`…`c51a603`) | Sim — `test_moy_rip_001.py`, `test_moy_intelligence_engine.py`, suíte oficial 473/473 | Pendente de auditoria independente Codex. |
| 2 | Centralização da autorização no backend | Sim — `content_access.py` com `reusable_question`, `authorial_question`, `simulation_question`, `practice_scope`, `require_available`, `shared_document`, `live_cache`, `private_document`, `authorial_snapshot`; Raio-X, estratégia, contadores e metadados de banca migrados para a política central | Sim — regressões direcionadas + duas suítes oficiais completas + `test_board_intelligence.py` 9/9 | Pendente de revisão independente. Restam totais agregados administrativos sem enunciado. |
| 3 | Registro de titularidade dos conteúdos | Sim — `private_origin` grava `owner_user_id` + `source_layer`; fallback legado `generated_by_user_id` só sem conflito | Sim — regressão `test_legacy_owner_fallback_and_bancadna_quota_excludes_derivatives`; `test_moy_rip_001.py` 34/34 no bloco | Sem backfill de dados históricos; risco residual registrado. |
| 4 | Isolamento por concurso e cargo | Sim — `practice_scope`, `authorial_snapshot`, `simulation_question` e validações de contexto nos fluxos de prática/simulado | Sim — E2E `test_full_e2e_intelligence_engine_postgres` e suíte oficial | Pendente de auditoria independente. |
| 5 | Gravação de tentativas incompletas | Sim — submit valida todas as questões antes de criar `SimulatedExamAttempt`/`QuestionAttempt`; retorna 409 sem gravar parcial | Sim — `test_incomplete_intelligence_simulation_submit_is_atomic` + E2E | Pendente de auditoria independente. |
| 6 | Contagem da cota BancaDNA | Sim — contagem restrita a `Question.is_ai_generated` com `generated_by_user_id` e `GeneratedBancaQuestion`; conversões de flashcard usam `owner_user_id` e não entram na cota | Sim — `test_legacy_owner_fallback_and_bancadna_quota_excludes_derivatives`, `test_plan_entitlements.py` + `test_commercial_access.py` 37/37 | Pendente de auditoria independente. |
| 7 | Revalidação indevida do acervo autoral em consulta | Sim — leitura usa `authorial_snapshot` somente-leitura; acervo autoral não é consolidado em GET | Sim — E2E, `test_moy_intelligence_engine.py` e suíte oficial | Pendente de auditoria independente. |
| 8 | Alteração indevida do estado do concurso em leitura | Sim — caminhos de leitura do acervo/concurso sem `_ensure_ssot_snapshot`/consolidação; auditoria estática de handlers GET registrada | Sim — E2E + suíte oficial; auditoria estática documentada em `MOY_SEC_RIP_001.md` | Pendente de revisão independente; GET administrativo de segurança e polling PIX têm commit fora do estado de concurso. |
| 9 | Separação entre conteúdo autoral e oficial | Sim — `reusable_question` exclui autoral; `authorial_question` exige vínculo de escopo/snapshot; `shared_document`/`document_provenance` rejeitam autoridade autoral | Sim — `test_unverified_authorial_document_links_remain_unverified_and_separate`, E2E, suíte oficial 473/473 (sem regressão comercial) | Pendente de auditoria independente. |
| 10 | Plano de 4 semanas usa tópicos do cargo/edital, não do edital inteiro | Sim — `_plan_topics` exige vínculo do cargo/edital, tópico validado, escopo do cargo e questão autoral aprovada | Sim — asserts no E2E e suíte oficial | Pendente de auditoria independente. |
| 11 | Preservação de vínculos documentais não verificados no PostgreSQL | Sim — material autoral não é promovido a evidência oficial/compartilhada; vínculo permanece no banco | Sim — teste dedicado: vínculo/tópico permanecem `LEGACY_UNVERIFIED` e triggers bloqueiam promoção a `VALIDATED` | Pendente de auditoria independente. |
| 12 | Testes de regressão e auditoria independente | Parcial no executor — regressões adicionadas e documentação/bundle produzidos | Sim — backend 473 passaram / 0 falhas / 0 ignorados em duas suítes; frontend Vitest 59/59; `tsc --noEmit` 0 | NÃO aprovado pelo executor: auditoria independente final pelo Codex ainda obrigatória. |

## Contagem detalhada da suíte oficial

- Core: 364 coletados, 364 executados, 364 aprovados, 0 reprovados, 0 ignorados.
- SSOT: 56 coletados, 56 executados, 56 aprovados, 0 reprovados, 0 ignorados.
- Commercial: 53 coletados, 53 executados, 53 aprovados, 0 reprovados, 0 ignorados.
- Total: 473 coletados, 473 executados, 473 aprovados, 0 reprovados, 0 ignorados.
- Frontend: 10 arquivos, 59 testes aprovados; TypeScript sem erros.
- Repetições: duas execuções completas consecutivas da suíte oficial passaram em `c268807`; alteração posterior restrita a `board_intelligence.py` validada em `test_board_intelligence.py` (9/9) e revalidada na execução final da suíte.
