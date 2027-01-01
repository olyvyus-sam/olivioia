# MOY-SEC-RIP-001 — checkpoint de segurança (31/12/2026)

Worktree: `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/work` (misscat)
Branch: `fix/moy-sec-rip-001-isolamento-pedagogico`
Base: `c1494e013c83af3008c52488a3cbce015f245ddd`
SHA de implementação: `c51a603c29e212ef7a3982778dc2689368dc06be` (o commit de documentação é o HEAD seguinte da branch; confirmar com `git rev-parse HEAD`).
Estado: worktree limpo, sem push/merge/deploy, sem alteração de produção; nenhuma outra branch/worktree modificada.

## Entregas

- 8 commits locais de segurança/documentação sobre a base (`ecf027d`, `d9e016f`, `909fc15`, `ae1921e`, `9166bd2`, `74918b7`, `c268807`, `c51a603`).
- Itens 02, 03, 05, 06, 08, 09 e 11 corrigidos/testados; regressões da suíte anterior resolvidas.
- `docs/moy/MOY_SEC_RIP_001.md` e `docs/moy/MOY_SEC_RIP_001_MATRIZ_SEGURANCA.md` criados.
- `AGENTS.md` atualizado com regras permanentes de isolamento pedagógico.
- Documentos de continuidade em `/home/olyvyus/moy/auditoria/MOY-SEC-RIP-001/` (local e misscat) atualizados.
- Bundle inicial `sec-rip-001-ae1921e.bundle` (SHA-256 `11fb282648eb62d74bfb432c1a8deff7083bce66cae9ec14c97c3f92361a1ba4`) e bundle final `sec-rip-001-final.bundle` na raiz `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/`; verificação em `MOY-SEC-RIP-001_EVIDENCIAS.md`.

## Validação real

- Backend oficial (`bash scripts/qa/rip002c.sh suite`): 473 coletados/executados/aprovados (core 364 + ssot 56 + commercial 53), 0 falhas, 0 ignorados. Duas execuções completas consecutivas passaram em `c268807`; execução final revalidada no HEAD após documentação.
- Frontend: Vitest 59/59; `tsc --noEmit` exit 0.
- Reconciliação 467 x 470 x 473 registrada em `docs/moy/MOY_SEC_RIP_001.md`.

## Recomendação e próximo passo

Implementação e evidências do executor estão prontas para auditoria independente. O executor NÃO declara homologação independente nem GO. O Codex deve revisar `c1494e0..HEAD`, conferir o bundle final, repetir os testes se necessário e emitir parecer GO/NO-GO antes de qualquer push, merge ou deploy.

Prompt de retomada:

```text
Retome MOY-SEC-RIP-001 em /home/olyvyus/moy/staging/sec-rip-001-c1494e0/work (branch fix/moy-sec-rip-001-isolamento-pedagogico, HEAD atual da branch). Leia docs/moy/MOY_SEC_RIP_001.md, docs/moy/MOY_SEC_RIP_001_MATRIZ_SEGURANCA.md, HANDOFF_CODEX.md, AGENTS.md e os quatro documentos em /home/olyvyus/moy/auditoria/MOY-SEC-RIP-001/. Confira o bundle final e as evidências, faça auditoria independente de c1494e0..HEAD e emita parecer GO/NO-GO. Não faça push, merge ou deploy sem autorização explícita. Não reabra trabalho de outras branches/worktrees.
```

# MOY-SEC-RIP-001 — auditoria independente e publicação (01/01/2027)

Worktree: `/home/olyvyus/moy/staging/sec-rip-001-c1494e0/work` (misscat)
Branch: `fix/moy-sec-rip-001-isolamento-pedagogico`
Base: `c1494e013c83af3008c52488a3cbce015f245ddd`
HEAD auditado: `0d151a32b8f15153a35317181a0ac51079dd3f41`
Parecer: **GO** para publicação da branch dedicada e início de D em staging; **NO-GO** para merge em `main`, deploy ou liberação comercial.
Relatório: `docs/moy/MOY_SEC_RIP_001_AUDITORIA.md`.

## Auditoria independente (OpenCode)

- Worktree limpo; bundle final conferido (`8fc170c42be852ec0ee06f092018c378f962b6ba1cda3ec3a01f6104cde5216c`) e `git bundle verify` OK.
- Suíte oficial reexecutada em `0d151a3` (PostgreSQL 16 descartável, sem rede): `rip002c-suite-GSwV3gcH` — core 364/364, ssot 56/56, commercial 53/53 (473 aprovados, 0 falhas, 0 ignorados).
- Frontend reexecutado: Vitest 10 arquivos / 59 testes aprovados; `tsc --noEmit` exit 0; diff frontend vazio.
- Revisão estática dos leitores de questões e dos pontos apontados no C.R sem regressão identificada; sem segredos reais no diff.
- Riscos residuais e ressalvas registrados no relatório de auditoria.

## Publicação e próximo passo

- Branch publicada em `origin/fix/moy-sec-rip-001-isolamento-pedagogico` (sem force push, sem merge/deploy; SHA remoto conferido no fechamento).
- Próxima ação: iniciar MOY-RIP-002-D em branch própria derivada desta branch, conectando os módulos restantes da matriz ao `pedagogical_retrieval` com testes PostgreSQL descartável e sem novos serviços pagos.

As seções abaixo são o histórico anterior preservado.

# C.R — NO-GO para D e E

misscat · /home/olyvyus/moy/staging/rip002cr-bde3b39/work
https://github.com/olyvyus-sam/olivioia.git · feat/moy-rip-002-d-universalizacao
Referência publicada de C verificada em bde3b39d4af0c14af2742ed8f276c6cd10a0944b.
O registro local pós-push de C permanece preservado no checkout de origem.
467 testes existentes passaram; um cenário adicional de isolamento falhou.
Relatório docs/moy/MOY_RIP_002_CR.md. Evidências, manifesto e backup na raiz pai.

Prompt de retomada:
Retome MOY-RIP-002-C.R no worktree indicado. Confira SHA256SUMS e leia
review-private.md no misscat. Corrija o isolamento pedagógico identificado,
execute o cenário adicional com dois alunos e a matriz completa, obtenha revisão
independente e emita novo parecer. Não iniciar D nem E antes da liberação.
Preserve produção, /gestao, branch C e trabalhos paralelos.

# MOY-RIP-002-C — checkpoint de 31/12/2026

misscat, /home/olyvyus/moy/staging/rip002c-6a0e565/work
https://github.com/olyvyus-sam/olivioia.git · qa/moy-rip-002-c
Entrada preservada 6a0e565. Commits a85461a, 07db883 e 9dbb187.
Consultar docs/moy/MOY_RIP_002_C.md. Na raiz pai executar
sha256sum -c SHA256SUMS e git -C work bundle verify ../candidate.bundle
a partir de /home/olyvyus/moy/staging/rip002c-6a0e565.

467 aprovados, zero falhas e ignorados, PostgreSQL 16 até 027.
Rollback 027 → 025 → 027 preservou modo e histórico sintéticos. Usar a 026
deste candidato. Diff SQL bruto tem extensões deliberadas. Não autopublicar os
15 commits comerciais ausentes de origin/integration/moy-plg-pci-4079a3a.

Retomada por revisor independente: avaliar 6a0e565..HEAD e as evidências antes
da homologação. Não iniciar D automaticamente. NO-GO comercial.
As seções abaixo são o histórico anterior.

# Candidato local PostgreSQL — QA, misscat

Worktree /home/olyvyus/moy/staging/rip002b-verificacao-WOljYHoH/qa
em qa/moy-rip-002-b, base comercial local 1802dae. Esta cópia inclui apenas o
delta RIP corrigido sobre essa base e as fixtures PostgreSQL sem bypass. Executar
bash scripts/qa/rip002_postgres.sh no misscat com a imagem de dependências local.
As referências do checkout repo abaixo são da outra branch. Não fazer push deste
histórico comercial sem revisão específica dos commits inéditos.

# MOY-RIP-002-B — continuidade no misscat

- Origem oficial https://github.com/olyvyus-sam/olivioia.git. Recuperado em
  /home/olyvyus/moy/staging/rip002b-verificacao-WOljYHoH/repo, misscat.
- Pacote /home/olyvyus/moy/handoff/moy-rip-002-a, sha256sum -c SHA256SUMS
  17/17, três bundles completos, git fsck --full limpo. 353 entradas conferidas.
- fix/moy-rip-002-reconciliacao publicada em 3b0d7bdfc0efc1c940d85c0a7dc81a077594204d.
  Correções em fix/moy-rip-002-b-isolation. Os caminhos e bloqueios abaixo são
  históricos do Acer. Não usar o origin do bundle como destino de publicação.
- NO-GO. A base 4ca9b9d não contém 022–025. C depende de integração revisada.
  Evidências e worktree qa em ../ (relativo a repo). Não promover para main.

# HANDOFF_CODEX.md — MOY-RIP-002-A (reconciliação Git + transferência)

## Estado atual (fonte da verdade)

- **Repositório oficial:** `https://github.com/olyvyus-sam/olivioia.git` (público),
  `main` oficial verificada em `4ca9b9d74a17c9e32eed1dcdfa8813d1852f4e93`.
- **Worktree reconciliado (trabalhar aqui):**
  `/home/olyvyus/moy/workspace/olivioia-rip002-reconciliacao`
  branch `fix/moy-rip-002-reconciliacao`.
  Commits: `204d616` (backend), `0e368e6` (frontend), `e4279ba` (docs),
  `566de99` (correção de indexação de tuplas preservando o isolamento por user_id da main).
- **Diretório original preservado (não apagar):**
  `/home/olyvyus/moy/workspace/olivioia`, branch
  `fix/moy-simulados-inteligencia-pedagogica-universal` em
  `daa55e519f848dfc2e3ea6553af01492daac77d0` (baseline local `060a61d`).
- **Históricos:** independentes (Cenário C). O snapshot não tem ancestralidade com o
  oficial; `e3012a3` não existe no repositório oficial. A estratégia foi cherry-pick
  dos 3 commits sobre `official/main`, sem unir históricos e sem `--allow-unrelated-histories`.
- **Backups (verificados):** `/home/olyvyus/moy/backups/moy-rip-002-a/` e
  `/tmp/opencode/moy-rip-002-a-backup/` — bundle completo, patches, tar da árvore,
  `MANIFEST.txt` e `SHA256SUMS`.
- **Espelho oficial local:** `/home/olyvyus/moy/reference/olivioia.git`.
- **Ferramentas portáteis:** Git `/tmp/opencode/gitroot/usr/bin/git` (definir também
  `GIT_EXEC_PATH=/tmp/opencode/gitroot/usr/lib/git-core` para HTTPS), Node
  `/tmp/opencode/node/bin`, Python `/tmp/opencode/venv`. Sem Docker/PostgreSQL.
- **Push:** impedido por falta de credencial (HTTPS sem usuário/token; SSH
  `Permission denied (publickey)`). Branch remota `fix/moy-rip-002-reconciliacao`
  ainda não existe. Para publicar: `git push -u origin fix/moy-rip-002-reconciliacao`.
  Nunca fazer force push/merge/deploy.
- Produção `moy.ia.br` não foi alterada; nenhuma migração foi aplicada.

## Validação já executada (real)

- `py_compile` dos `.py` alterados: OK.
- Sem marcadores de conflito.
- `pytest tests/test_moy_rip_001.py -q -o asyncio_mode=auto`: **16 passed**.
- `npx tsc --noEmit`: OK (worktree reconciliado).
- `npx vitest run`: **9 arquivos / 54 testes passed**.
- Não executados: suíte backend completa, E2E, chamadas reais a APIs/IA.

## Decisões e riscos

- A `main` oficial continha correção de isolamento por `user_id` em `simulated_exams.py`
  ausente no snapshot; foi preservada.
- A `main` oficial quebrava a criação de simulado ao desempacotar tuplas de 2 campos
  para candidatos de 3 colunas; corrigido em `566de99`.
- Detalhes completos: `docs/moy/MOY_RIP_002_A_RELATORIO_RECONCILIACAO.md`.
- Riscos abertos: push pendente de credencial; migração 026 não homologada em staging;
  RIP ainda não universalizado em todos os módulos; suíte completa com falhas
  ambientais/pré-existentes a tratar em MOY-RIP-002-F.

## Próximas etapas (MOY-RIP-002)

- **B:** auditoria independente do diff reconciliado (`official/main..HEAD`).
- **C:** homologar migração 026 em PostgreSQL/staging descartável.
- **D:** universalizar `pedagogical_retrieval` nos módulos restantes da matriz.
- **E:** validar API das Questões/QG-01 e IAs reais com cota/orçamento.
- **F:** corrigir/validar suíte completa no CI oficial.
- **G:** homologação UX/UI desktop e mobile.
- **H:** preview integrado e auditoria final.

## Prompt de retomada ao Codex

```text
Retome em /home/olyvyus/moy/workspace/olivioia-rip002-reconciliacao (branch
fix/moy-rip-002-reconciliacao). Leia AGENTS.md (itens 25–30), HANDOFF_CODEX.md,
docs/moy/MOY_RIP_002_A_RELATORIO_RECONCILIACAO.md, docs/moy/MOY_RIP_001.md e
docs/moy/MOY_RIP_001_MATRIZ_INTEGRACAO.md. Se o push ainda não ocorreu, obtenha
transporte autorizado e publique somente esta branch dedicada (sem force push, sem
merge/deploy). Execute MOY-RIP-002-B a H na ordem documentada, começando pela
auditoria independente do diff contra 4ca9b9d. Faça checkpoints e atualize este
handoff ao atingir 15% de capacidade restante. Nunca use Grok nem altere /gestao
ou produção.
```
