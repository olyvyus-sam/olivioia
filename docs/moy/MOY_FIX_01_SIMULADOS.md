# MOY-FIX-01 — Correção integral de `/simulados`

## Causas-raiz identificadas

1. **Botões de criação permanentemente desabilitados**: `/api/v1/questions/exams-summary`
   não retornava contagem de questões e `DisciplineSummary`/`ExamIngestedSummary` não
   tinham `total_questions`/`questions_count`. O frontend calculava `availableQCount = 0`,
   ativava `hasZeroQuestions` e desabilitava "Salvar para Depois" e "Gerar e Iniciar".
2. **RIP-001 ausente na criação**: o fallback de `simulated_exams.py` chamava
   `UniversalQuestionEngine.select_questions` sem `gateway`/`external_query`, nunca
   consultando a API das Questões; erros retornavam 404 genérico.
3. **Persistência/retomada inexistentes**: não havia coluna `mode`, endpoint de
   rascunho/progresso, nem retomada no modal; `submit` não marcava `status="completed"`,
   então simulados concluídos continuavam em "Salvos".
4. **Histórico incompleto**: sem `completed_at` explícito; "Refazer" reenviava o simulado
   histórico (409); não havia revisão de tentativa (gabarito comentado).
5. **UX silenciosa**: falhas parciais de `Promise.allSettled` eram ignoradas; "Atualizar"
   sem feedback; exclusão sem confirmação; contadores só mudavam após reload.

## Correções entregues

Backend:
- `questions.py` + `schemas/question.py`: contagem real de questões elegíveis (mesmo
  critério do pool de simulados: `exam_id`, `review_status=validated`, não anulada,
  resposta não alterada, snapshot e tópicos validados), por disciplina e por concurso.
- `SimulatedExam.mode` + migração `026_simulated_exam_mode_progress.py`.
- `SimulatedExamRead` expõe `mode`, `status`, `answers_draft`, `elapsed_seconds`;
  `QuestionRead` expõe `question_origin` e `source_reference`.
- `GET /simulated-exams` filtra concluídos e devolve progresso.
- `PATCH /simulated-exams/{id}/progress`: salva rascunho validando IDs e bloqueando
  simulado concluído.
- `POST /simulated-exams/{id}/submit`: marca `completed` e grava tempo saneado.
- `GET /simulated-exams/attempts/history`: inclui `completed_at`, `attempt_id`, título.
- `GET /simulated-exams/attempts/{attempt_id}/review`: revisão com enunciado,
  alternativas, resposta, gabarito, comentário, origem e checagem de propriedade.
- `POST /simulated-exams/{id}/retry`: novo caderno livre para refazer sem reenviar
  simulado histórico; questiona propriedade.
- Criação usa MOY-RIP-001 quando o pool interno é insuficiente/vazio; proveniência
  persistida; questões externas expiradas não são servidas; `license_guard` purga
  espelhos expirados.
- Falha total retorna `detail` estruturado com `code`, `message` e `policy`.

Frontend:
- Contagem correta e remoção do bloqueio por acervo interno vazio (RIP busca fontes).
- Mensagens de progresso: "Seu simulado está sendo preparado." / "Estamos buscando
  questões compatíveis com o seu concurso." / validação antes da entrega.
- "Atualizar" com estado `Atualizando...`, aviso de sucesso/parcial e erro por aba.
- Confirmação inline antes de excluir; contador dinâmico.
- Rascunho exibido no card ("Rascunho salvo: X/Y", tempo) e botão "Retomar Prova".
- Autosave de respostas/tempo no modal (`PATCH .../progress`) e restauração ao abrir.
- Histórico com "Revisar questões" (modal com gabarito comentado) e "Refazer" via
  endpoint de retry.

## Testes

- `backend/tests/test_moy_rip_001.py`: 16 testes (contratos, cenários A–E/free,
  validação, proveniência, política de fontes, falha transparente, IA rotulada e ciclo
  API real via ASGI+SQLite: criar → rascunho → listar → concluir → histórico → revisar
  → refazer → isolamento IDOR).
- `npx tsc --noEmit`: sucesso.
- `npx vitest run`: 58 testes existentes passando (10 arquivos).
- Limitação: sem PostgreSQL/stack real, sem chamadas reais à API das Questões/IA e sem
  screenshots E2E; considerar antes de produção.
