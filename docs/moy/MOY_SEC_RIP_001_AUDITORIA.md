# MOY-SEC-RIP-001 — Auditoria independente e parecer

Data: 2027-01-01
Auditor: OpenCode (sessão independente, não executora dos commits auditados)
Repositório oficial: `https://github.com/olyvyus-sam/olivioia.git`
Worktree auditado: `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/work` (misscat)
Branch: `fix/moy-sec-rip-001-isolamento-pedagogico`
Base: `c1494e013c83af3008c52488a3cbce015f245ddd` (`feat/moy-rip-002-d-universalizacao`)
HEAD auditado: `0d151a32b8f15153a35317181a0ac51079dd3f41`
Intervalo: `c1494e0..0d151a3` (9 commits)
Estado da worktree: limpa, sem alterações não commitadas, sem stash.

## 1. Resultado

**GO** para publicar a branch dedicada `fix/moy-sec-rip-001-isolamento-pedagogico` e
para iniciar a etapa D em staging descartável, com as ressalvas e riscos residuais
listados na seção 6.

**NO-GO** para merge em `main`, deploy em produção ou liberação comercial. A
auditoria cobre apenas o intervalo informado e não substitui revisão comercial ou
homologação de produto em produção.

## 2. Verificações executadas nesta auditoria

| Verificação | Comando / artefato | Resultado |
|---|---|---|
| Estado do Git | `git status --porcelain`, `git rev-parse HEAD` | Limpo; HEAD `0d151a32b8f15153a35317181a0ac51079dd3f41` |
| Bundle final | `sha256sum sec-rip-001-final.bundle` | `8fc170c42be852ec0ee06f092018c378f962b6ba1cda3ec3a01f6104cde5216c` (confere com `MOY-SEC-RIP-001_EVIDENCIAS.md`) |
| Integridade do bundle | `git bundle verify` | OK; refs `fix/moy-sec-rip-001-isolamento-pedagogico` em `0d151a3` e `feat/moy-rip-002-d-universalizacao` em `c1494e0`; histórico completo |
| Suíte oficial backend (PostgreSQL 16 descartável, sem rede externa) | `bash scripts/qa/rip002c.sh suite` em `0d151a3` | Execução `rip002c-suite-GSwV3gcH`: core 364/364, ssot 56/56, commercial 53/53 — **473 aprovados, 0 falhas, 0 ignorados** |
| Frontend | `npx vitest run` em cópia limpa do frontend | **10 arquivos / 59 testes aprovados** |
| TypeScript | `npx tsc --noEmit` | Exit 0, sem erros |
| Diff frontend | `git diff --stat c1494e0..HEAD -- frontend` | Vazio (nenhuma alteração de UI nesta branch) |
| Varredura de segredos no diff | `git grep` em arquivos alterados | Nenhuma credencial/segredo real; apenas literais sintéticos de teste (`not-used-in-tests`, `QaStrongPassword@2026`) já usados em fixtures |
| Revisão estática dos leitores de questões | `grep` por `select(Question` em `backend/app` | Leitores de aluno migrados para `content_access` (`reusable_question`, `simulation_question`, `practice_scope`, `authorial_question`); exceções restantes são agregados administrativos sem enunciado, revalidação administrativa `boards:curate` ou consultas já filtradas por `user_id` |

## 3. Revisão do ponto de falha do C.R

A revisão independente anterior (`MOY_RIP_002_CR.md` / `review-private.md`) apontou
falha de isolamento em `bde3b39` nos fluxos de simulado, questões, Intelligence e
Sessões de Estudo. Nesta branch foram verificados os pontos corrigidos:

- **Titularidade antes do consumo:** `content_access.reusable_question` unifica
  `owner_user_id` canônico, fallback legado `generated_by_user_id` somente sem conflito,
  validade de revisão, revogação/expiração, exclusão de material autoral do acervo
  público e separação de espelhos licenciados (`external_licensed_cache`) do pool
  comum. Espelhos externos só são legíveis dentro da tentativa do titular e com
  licença viva (`live_cache` + `attempt=True`).
- **Consulta individual e resposta:** `questions.py` (`GET /questions/{id}` e
  `POST /questions/{id}/attempt`) aplica `reusable_question` com o usuário autenticado,
  retornando 404 para conteúdo de terceiros.
- **Intelligence Engine:** listagem, resposta individual, sessão de simulado (GET e
  submit) e métricas filtram por `reusable_question`/`authorial_question` +
  `practice_scope`, e validam contagem integral das questões antes de responder
  (409 quando incompleto).
- **Simulados:** criação, consulta, revisão, retry e submissão usam
  `simulation_question` vinculado ao snapshot/exame do simulado e validam todas as
  questões originais antes de persistir tentativa (`409` sem tentativa parcial).
- **Sessões de Estudo:** simulado da sessão exige vínculo `study_session_id` +
  `user_id`; respostas exigem questão pertencente ao simulado e autorizada;
  fallback de questões usa `reusable_question`.
- **Documentos privados e RAG:** `private_document`, `shared_document`,
  `qdrant_client._authorized` (rehidratação pelo PostgreSQL) e o pipeline de
  documentos restringem chunks a titular/estado concluído; material autoral não é
  promovido a evidência oficial (`shared_document`/`document_provenance`).
- **Catálogo:** notificação final e evento `COMPLETED` são gravados no mesmo commit
  (`_record_stage` não sobrescreve mais a notificação final), eliminando a corrida
  que gerou falha na execução anterior.
- **Cota BancaDNA:** contagem restrita a gerações de IA com reserva e
  `GeneratedBancaQuestion`; derivados de flashcard (`private_origin`) não consomem
  cota.
- **Vínculos não verificados:** teste dedicado em PostgreSQL confirma permanência em
  `LEGACY_UNVERIFIED` e bloqueio por triggers de promoção a `VALIDATED`.

As regressões novas em `backend/tests/test_moy_rip_001.py` cobrem o cenário de dois
alunos sintéticos (privado x público, consulta, resposta, busca, espelho com licença
viva/revogada/expirada), atomicidade de submissão incompleta, cota BancaDNA,
separação autoral x oficial e vínculos documentais.

## 4. Evidências

- Execução da suíte nesta auditoria:
  `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/rip002c-suite-GSwV3gcH/result`
  - `core rc=0` — `364 passed, 20 warnings`
  - `ssot rc=0` — `56 passed, 18 warnings`
  - `commercial rc=0` — `53 passed, 18 warnings`
- Bundle final e documentos de evidência do executor em
  `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/sec-rip-001-final.bundle` e
  `/home/olyvyus/moy/auditoria/MOY-SEC-RIP-001/`.
- Frontend reexecutado em `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/frontend-qa-WaXHZMOT`.

## 5. Publicação

Autorizada a publicação apenas da branch dedicada
`fix/moy-sec-rip-001-isolamento-pedagogico` no remoto oficial, sem force push,
sem merge em `main`, sem deploy e sem alteração de produção. O SHA remoto deve ser
conferido contra o HEAD local após o push e registrado no handoff.

## 6. Riscos residuais (aceitos para esta etapa, não para produção)

1. Sem backfill de dados legados; registros antigos com `generated_by_user_id`
   dependem do fallback compatível e de revisão de titularidade.
2. Totais agregados administrativos e contadores públicos de catálogo podem
   contabilizar linhas privadas em números agregados, sem expor enunciado.
3. `simulated_exams.py` grava `generated_by_user_id` em questões RIP de simulado;
   confirmado que não cria derivado de flashcard nem amplia cota indevidamente, mas
   o ponto permanece documentado para revisão futura.
4. Endpoints administrativos de segurança e polling PIX mantêm `commit` em GET fora
   do estado documental do concurso; auditoria estática é complementar.
5. O `scripts/qa/rip002c.sh` valida com a imagem local de dependências
   `moy-qa-backend:1802dae...`; o CI oficial com PostgreSQL/Alembic permanece etapa
   própria (MOY-RIP-002-F).
6. Nenhuma chamada real a provedores de IA/API das Questões foi executada nesta
   auditoria; etapa E permanece dependente de cota/orçamento autorizados.

## 7. Próxima ação

1. Publicar `fix/moy-sec-rip-001-isolamento-pedagogico` (`0d151a3` + commit desta
   auditoria) e conferir o SHA remoto.
2. Iniciar MOY-RIP-002-D em branch própria derivada desta branch, conectando os
   módulos pedagógicos restantes da matriz ao `pedagogical_retrieval`, com testes
   PostgreSQL descartável e sem novos serviços pagos.
