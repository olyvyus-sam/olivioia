# MOY-RIP-002-A — Relatório de reconciliação Git e transferência para o Codex

## 1. Identificação

- **Operação:** MOY-RIP-002-A — reconciliação Git, preservação integral e transferência segura.
- **Objetivo:** preservar o trabalho MOY-FIX-01 + MOY-RIP-001 e reconciliá-lo com o
  repositório oficial sem force push, sem merge na `main` e sem deploy.
- **Diretório original (preservado):** `/home/olyvyus/moy/workspace/olivioia`
- **Diretório reconciliado (worktree isolado):**
  `/home/olyvyus/moy/workspace/olivioia-rip002-reconciliacao`
- **Repositório oficial verificado:** `https://github.com/olyvyus-sam/olivioia.git`
  (público; default `main`; espelho local em `/home/olyvyus/moy/reference/olivioia.git`).
- **Branch original preservada:** `fix/moy-simulados-inteligencia-pedagogica-universal`
  em `daa55e519f848dfc2e3ea6553af01492daac77d0` (intacta).
- **Branch reconciliada:** `fix/moy-rip-002-reconciliacao`.
- **SHA de referência oficial (`main`):** `4ca9b9d74a17c9e32eed1dcdfa8813d1852f4e93`.
- **Commits relevantes:**
  - original: `060a61d` baseline, `9fbb2b2` backend, `c108c74` frontend, `daa55e5` docs;
  - reconciliado: `204d616` backend, `0e368e6` frontend, `e4279ba` docs (cherry-picks
    equivalentes), `566de99` correção de indexação de tuplas preservada do baseline.
- **Push:** ver seção 6 (resultado da tentativa real registrado no fechamento).

## 2. Preservação (Etapa A — concluída antes de qualquer alteração)

- **Backups redundantes:**
  - `/home/olyvyus/moy/backups/moy-rip-002-a/`
  - `/tmp/opencode/moy-rip-002-a-backup/`
- **Bundle Git completo (todas as refs locais):**
  - `olivioia-rip002a-allrefs.bundle`
  - SHA-256 `c95cfcf8dee0c4d46137b842625b7bbf36781eec8b34588f6df2ab212396d041`
  - validado com `git bundle verify` (“histórico completo”) e clone de verificação
    em `/tmp/opencode/rip002a-verify-clone` com os 4 commits.
- **Patches por commit:** `patches/0001-...patch`, `0002-...patch`, `0003-...patch`
  (`git format-patch --binary 060a61d..daa55e5`).
- **Árvore completa:** `olivioia-rip002a-tree-daa55e5.tar.gz` (1129 arquivos),
  SHA-256 `5624e5766eba8f2767110d917c3ebe1e325d3052fd181e8e03d3f58f49af803b`.
- **Manifesto:** `MANIFEST.txt` (branch, SHAs, commits, patches, contagem de arquivos).
- **Integridade:** `SHA256SUMS`; `git status` limpo no momento do backup (nenhuma
  alteração não commitada a preservar). O snapshot original `/tmp/opencode/moy-d21`
  não foi apagado.
- **Recuperação:**
  ```bash
  git clone /home/olyvyus/moy/backups/moy-rip-002-a/olivioia-rip002a-allrefs.bundle olivioia-recuperado
  cd olivioia-recuperado && git checkout fix/moy-simulados-inteligencia-pedagogica-universal
  # ou, para reaplicar sobre outra base:
  git am /home/olyvyus/moy/backups/moy-rip-002-a/patches/*.patch
  ```
- Nenhum segredo, `.env`, chave ou credencial foi incluído nos artefatos.

## 3. Diagnóstico (Etapas B e C)

- **Causa da ausência de remote:** o Git original não estava instalado no ambiente
  anterior; o repositório foi inicializado localmente a partir de cópia de snapshot
  (`/tmp/opencode/moy-d21`) sem configurar `remote origin`.
- **Repositório oficial:** identificado de forma inequívoca pela documentação interna
  (`docs/ETAPA_02_RELATORIO_HOMOLOGACAO.md`, URLs `github.com/olyvyus-sam/olivioia`),
  confirmado por `git ls-remote` e API pública do GitHub. Não havia worktrees/clones
  oficiais prévios na máquina; o único clone existente era o próprio snapshot local.
- **Credenciais:** nenhuma credencial utilizável para push foi encontrada (sem
  `~/.gitconfig`, sem `~/.git-credentials`, sem token em variáveis de ambiente; chave
  SSH local recusada pelo GitHub com `Permission denied (publickey)`).
- **Ancestralidade:** **Cenário C — históricos independentes.** `git merge-base
  060a61d official/main` retorna vazio (baseline é commit raiz de snapshot). O SHA
  histórico `e3012a3` **não existe** no repositório oficial (nem após `--mirror`).
  A branch oficial `integration/moy-plg-pci-4079a3a` está em `5f53ecb`; `4079a3a`
  existe em `fix/moy-commercial-landing-p0-20261226`.
- **Relação snapshot x oficial:** 180 arquivos diferem de `official/main`; nos
  arquivos tocados pelo MOY-FIX-01, apenas
  `backend/app/api/v1/endpoints/simulated_exams.py` diferia (a `main` oficial contém
  correção de isolamento por `user_id` ausente no snapshot). Os demais arquivos
  tocados eram idênticos.
- **Estratégia adotada:** não unir históricos, não usar `--allow-unrelated-histories`,
  não publicar o snapshot como substituto. Espelhar o oficial, criar worktree isolado
  a partir de `official/main` e aplicar apenas os commits do trabalho via
  `git cherry-pick` (3 commits aplicados sem conflito), preservando a branch original.

## 4. Reconciliação (Etapa D)

- Worktree: `git worktree add -b fix/moy-rip-002-reconciliacao
  /home/olyvyus/moy/workspace/olivioia-rip002-reconciliacao official/main`.
- Cherry-picks limpos: `204d616`, `0e368e6`, `e4279ba`.
- **Divergência encontrada na validação:** a `main` oficial havia alterado a
  desempacotação de `candidates` em `simulated_exams.py` para `(qid, d_id) = item`,
  mas a query base continua retornando 3 colunas `(id, discipline_id, statement)`.
  Isso quebrava a criação de simulado (incluindo o teste de ciclo completo).
  Resolvido no commit `566de99` restaurando a indexação por `item[0]`/`item[1]`,
  preservando integralmente a correção oficial de isolamento por `user_id`.
- Nenhum arquivo de `/gestao`, design system, sidebar, produção ou funcionalidade
  paralela da MOY Premium UX/UI 360° foi alterado. Nenhuma migração foi aplicada.
- **Conflitos pendentes:** nenhum no worktree reconciliado.

## 5. Validação (Etapa E)

| Verificação | Resultado |
|---|---|
| `py_compile` nos `.py` alterados | Aprovado |
| Marcadores de conflito (`git grep`) | Nenhum |
| `pytest tests/test_moy_rip_001.py -q -o asyncio_mode=auto` | **16 passed** |
| `npx tsc --noEmit` (worktree reconciliado) | Aprovado |
| `npx vitest run` (worktree reconciliado) | **9 arquivos / 54 testes passed** |
| Suíte backend completa / E2E / chamadas reais | **Não executadas** nesta operação |

- **Limitações:** sem PostgreSQL/Docker, sem credenciais de API das Questões/IA, sem
  Playwright/screenshots; symlink temporário de `node_modules` removido após o teste.
- **Riscos restantes:** push pendente de credencial; suíte completa e homologação
  funcional continuam pendentes (ver MOY-RIP-002-B..H).

## 6. Push (Etapa F)

- Remoto oficial configurado no repositório local como `origin`
  (`https://github.com/olyvyus-sam/olivioia.git`). A branch original permanece intacta.
- **Tentativa real de push (HTTPS, não interativo):** falhou com
  `fatal: could not read Username for 'https://github.com': terminal prompts disabled`
  (código 128). A chave SSH local foi recusada pelo GitHub (`Permission denied
  (publickey)`); não há token/credencial Git configurada no ambiente.
- **Situação do push:** **impedido por falta de credencial de escrita**. Nenhum force
  push, merge ou deploy foi realizado; a branch remota não foi criada.
- **SHA local no momento da tentativa:** `97c4a5b6ce88e8fce32174d017d0a09c032ae910`
  (o commit documental seguinte altera apenas `HANDOFF_CODEX.md` e este relatório).
- Para publicar quando houver credencial autorizada:
  ```bash
  cd /home/olyvyus/moy/workspace/olivioia-rip002-reconciliacao
  git push -u origin fix/moy-rip-002-reconciliacao
  git ls-remote origin refs/heads/fix/moy-rip-002-reconciliacao
  ```

## 7. Continuidade — MOY-RIP-002-B..H

- **B:** auditoria independente do código reconciliado pelo Codex.
- **C:** homologação da migração `026_simulated_exam_mode_progress.py` em staging descartável.
- **D:** universalização do RIP-001 nas ferramentas pedagógicas restantes.
- **E:** validação real das APIs (API das Questões/QG-01) e provedores de IA.
- **F:** correção e validação da suíte completa de testes em Postgres/CI.
- **G:** homologação UX/UI desktop e mobile.
- **H:** preview integrado e auditoria final.

## 8. Prompt de retomada ao Codex

```text
Você é o Codex. Retome a MOY a partir do worktree reconciliado
/home/olyvyus/moy/workspace/olivioia-rip002-reconciliacao, branch
fix/moy-rip-002-reconciliacao. Leia AGENTS.md, HANDOFF_CODEX.md,
docs/moy/MOY_RIP_002_A_RELATORIO_RECONCILIACAO.md, docs/moy/MOY_RIP_001.md e
docs/moy/MOY_RIP_001_MATRIZ_INTEGRACAO.md. Se o push não tiver sido concluído por
falta de credencial, configure transporte autorizado e publique somente essa branch
dedicada (nunca force push/merge/deploy). Execute MOY-RIP-002-B: auditoria
independente do diff contra a main oficial 4ca9b9d; depois C (migração 026 em staging
descartável), D (universalizar pedagogical_retrieval), E (APIs/IAs reais com cota),
F (suíte completa em Postgres/CI), G (UX desktop/mobile) e H (preview/auditoria).
Respeite a política de tokens/checkpoints do AGENTS.md (itens 25–30) e atualize o
handoff ao atingir 15% de capacidade restante. Não altere produção nem /gestao.
```
