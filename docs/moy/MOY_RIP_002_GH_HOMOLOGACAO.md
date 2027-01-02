# MOY-RIP-002 G/H — ratificação de checkpoint e pendências

Data: 2027-01-01. Branch `qa/moy-rip-002-gh-evidencias`.
Referência de código testada: `52300edb7c83e2705b695e094a10fb831befa02d`. Commit documental: `10d924beba1ab131bc6e1b76cd014dc50fd3d207`.
Sem alterações de aplicação nesta retomada; produção permaneceu somente leitura.

## Resultado por microetapa

| Microetapa | Resultado verificado | Estado |
|---|---|---|
| 1. Checkpoint e CI | HEAD/upstream iguais a `52300ed`; worktree limpa; manifesto original 116/116. Actions Platform `53167554631` e SSOT `53167554629` concluídos com sucesso. Jobs de backend, migrações/paridade, regressões/comercial e frontend/SSOT concluídos. | PASS |
| 2. Ambiente | PostgreSQL descartável 16.16 responde a consultas; `moygh01-db`, `moygh01-api` e `moygh01-api3` em execução na rede privada `internal`; Next em `127.0.0.1:49397` responde 200. Os serviços não têm portas Docker publicadas. | PASS parcial: runtime atual confirmado; reprodução exige fixture/configuração privada já existente. |
| 3. Guia/Tutor com IA | UI manteve 422 fail-closed no cenário sem evidência elegível. Há 5 snapshots agregados, 1 marcado `VALIDATED` em todas as flags consultadas e 1 matrícula agregada de escopo coincidente; vínculo com a conta QA e proveniência do arquivo oficial não foram comprovados. Não houve geração real pelo navegador nesta retomada. Qwen 7B frio não foi repetido; a evidência E anterior registra timeout. A rede isolada não contém Ollama. Nenhuma chamada externa/custeada foi feita. | BLOQUEADA |
| 4. Experiência do assinante | Evidências anteriores: matriz 66/66, sessão iniciar/pausar/retomar/reset/autosave/reload/concluir; pular sessão; ensaio didático salvo 200 e redirect do Tutor; simulado de 30 questões, draft salvo e lido após reload, envio 200 via `fetch` autenticado no contexto do navegador. Não há prova de envio pelo controle visual nem leitura da correção/resultados na interface. Harness tinha `ReferenceError btn is not defined` depois da conclusão (HTTP 200) e `NS_BINDING_ABORTED` numa navegação não relacionada após redirect. Cópias corrigidas passam `node --check`; gravações não foram repetidas. Firefox não está instalado no cache atual; Chromium autenticado não completou o login e a validação read-only ficou inconclusiva. | PARCIAL / NO-GO para experiência integral |
| 5. Versão de segurança em produção | Leitura do container ativo mostra identidade de imagem diferente da tag local `moy-prod-backend:9c6657b`. A comparação reproduzível das fontes Python do container ativo com árvores Git não mostra correspondência integral. O relatório privado detalha contagens e IDs; não comprova ausência de exposição nem permite afirmar que todas as correções SEC estão implantadas. Nenhuma alteração foi feita em produção. | NÃO RATIFICADA |
| 6. NVIDIA Parse | Permanece desativado. Timeout e tentativas anteriores constam em `MOY_RIP_002_E_VALIDACAO_REAL.md`; não houve nova tentativa nem custo. | BLOQUEADA, não impede fluxos sem Parse |
| 7. Evidências | Baseline original preservada. Manifesto atualizado e verificado; cabeçalhos de sessão foram removidos dos logs que os continham. Scripts privados read-only e harness corrigido foram adicionados à pasta de evidências. | PASS |
| 8. Etapa H | Sem pacote integral para auditoria final: IA contextual real e jornada visual completa do simulado continuam sem prova; versão de segurança produtiva inconclusiva. | NO-GO |

## CI obrigatório

- Após o commit documental `10d924beba1ab131bc6e1b76cd014dc50fd3d207`, Actions Platform `53204227979` e Homologação SSOT `53204227883` também concluíram com sucesso; todos os quatro jobs obrigatórios passaram.

- `CI Concurso Platform`, run `53167554631`: sucesso. Frontend e backend; etapas de migrations Alembic/PostgreSQL, paridade ORM, regressões principal/SSOT/comercial e build/testes frontend concluídas.
- `Homologação SSOT`, run `53167554629`: sucesso. Integração SSOT/PostgreSQL e frontend (Vitest, TypeScript, lint, build) concluídos.
- Ambos correspondem ao SHA `52300edb7c83e2705b695e094a10fb831befa02d`. Não foi necessário reexecutar suites locais.

## Evidências e limites

- Checkpoint anterior: `/home/olyvyus/moy/staging/rip002gh-evidence/CHECKPOINT.md`.
- Manifesto atual: mesma pasta, `SHA256SUMS`; verificação integral registrada em `sha256-check.log`. Baseline inicial em `SHA256SUMS.initial-116`.
- Matriz visual: `final.log` (66 verificações; 11 rotas × 6 larguras), capturas existentes; detalhes funcionais em `interaction.log`, `complete.log`, `skip.log`, `didactic.log` e `exam2.log`.
- Falhas do runner atual estão preservadas e sanitizadas em `auth-path-check.log` e `post-submit-readonly.log`; não são evidência de falha do produto nem de aprovação.
- Diferença da imagem em execução: evidência somente leitura em `prod-runtime-hash-summary.log`; reprodução em `compare-prod-runtime.sh`. Não contém dados de usuários nem detalhes exploráveis.

## Pendências impeditivas

1. Provar a origem oficial/autorizada do documento ligado ao snapshot validado e sua correspondência com a conta sintética/tópico; depois executar Guia e Tutor ponta a ponta no browser com provedor real autorizado e sem custo novo.
2. Disponibilizar browser runner Playwright funcional na rede isolada (Firefox compatível ou Chromium autenticado), sem publicar portas; verificar resultado/correção do simulado na interface.
3. Reconciliar por evidência o image ID do container backend ativo com o artefato de release e o candidato SEC; não inferir versão por tag local.
4. QG-01 mantém singleflight apenas enquanto buscas idênticas estão concorrentes; chamadas idênticas sequenciais voltam ao provedor apesar do cache de questões por item. A ressalva foi confirmada no código/testes e não foi alterada nesta rodada; requer decisão/teste de cache por consulta sem violar licença ou freshness.
5. NVIDIA Parse continua opcional bloqueado por timeout. Não reativar até êxito real sem custo.

**Parecer:** CI PASS; staging visual/fluxos parciais PASS; prontidão integral G/H **NO-GO**; lançamento comercial **NO-GO**. Revisão independente ainda necessária.

## Matriz incremental para revisão independente · base 2a52f76 · checkpoint 6eb07e9

|Etapa|Resultado e prova restrita em retomada-ff|Pendência e ação|
|---|---|---|
|1 PASS|run.log e capturas, Firefox headless, sessão real|Preservar cache e wrapper|
|2 BLOCKED|tcu.pdf obtido do Cebraspe e SHA igual ao corpus, pdf.log com 3 testes aprovados|Ingerir pelo fluxo documental QA e validar escopo por matrícula|
|3 BLOCKED|local.log, carga fria e quente reais e timeout do cliente|Comprovar persistência na aplicação com contexto elegível|
|4 BLOCKED|Dependência da matrícula e evidência validada|Testar geração, fontes e recarga desktop e mobile|
|5 BLOCKED|exam-ui.log geração 422. ui3.log e score.png, clique real, persist.log com 30 questões e uma tentativa concluída em fixture QA preexistente duplicada para treino|Conferir pontuação com respostas conhecidas, CSRF, sessão e ensaio|
|6 BLOCKED|Política interna de 30 dias e coalescência concorrente|Conferir contrato vigente antes de reutilizar buscas|
|7 BLOCKED|SEC ancestral do candidato. Comparação anterior da imagem requer identificação do serviço MOY pelo roteamento|Reconciliar release por digest, aplicar controles em cópia isolada e validar regressões antes de revisão|
|8 PASS escopo|NVIDIA Parse — ADIADO POR DECISÃO ESTRATÉGICA DO PROPRIETÁRIO. Fora dos critérios G/H. Extração de dois PDFs oficiais aprovada|Reavaliar após 30 dias de operação comercial efetiva|
|9 BLOCKED|Manifesto incremental SHA256SUMS privado e checkpoint|Revisão independente do Antigravity e CI final|

Prevalece esta matriz sobre os registros históricos de Parse. Parecer comercial NO-GO.

## Revisão incremental e1c6f0a · NO-GO

|Microetapa|Estado e evidência privada gh-next-review|Próxima ação|
|---|---|---|
|1 PASS|Manifesto original e três PASS conferidos. browser.log, Firefox 162 headless via wrapper, login 200, dashboard e sessão, zero erros|Preservar PLAYWRIGHT_BROWSERS_PATH e pw-libs. Logs dinâmicos como next.private ficam fora do manifesto estático|
|2 BLOCKED|Edital TCU íntegro no checkpoint anterior|Confirmar ingestão, autorização documental e escopo da matrícula|
|3 BLOCKED|Cargas reais anteriores preservadas|Validar armazenamento do resultado após recarga|
|4 BLOCKED|Dependência do contexto oficial|Exercitar Guia e Tutor nos dois formatos de tela|
|5 BLOCKED|did.log confirma salvamento e timeout posterior de seletor. did-read.log confirma dois ensaios após recarga. regression.log registra CSRF por cookie e coalescência, dois aprovados|Conferir nota conhecida, sessão e proteção no fluxo real|
|6 BLOCKED|Contrato Pro sob responsabilidade do proprietário|Revisar permissões antes de alterar cache|
|7 BLOCKED|identity.log e runtime.txt confirmam backend 135/135 na base antiga. SEC fora da ancestralidade. Risco alto até ratificação comportamental|Reconstruir release em QA, reconciliar 18 commits exclusivos em cópia do candidato, validar isolamento e rollback com dados sintéticos, conferir digest e revisão independente|
|8 PASS escopo|NVIDIA Parse desativado, ADIADO POR DECISÃO ESTRATÉGICA DO PROPRIETÁRIO|Reavaliar após 30 dias de operação comercial efetiva|
|9 BLOCKED|SHA256SUMS incremental e pacote privado disponíveis|Ratificar CI e encaminhar para auditoria independente|

## Resolução Executiva Antigravity · branch `feat/moy-rip-002-gh-antigravity` · NO-GO (aguardando auditoria Codex)

| Microetapa | Estado | Resumo e Evidência Privada (`rip002gh-antigravity-evidence`) |
|---|---|---|
| 0 — Preparação e ratificação | PASS | Branch `feat/moy-rip-002-gh-antigravity` criada de `19dc21b`; stack isolada `moy-ag-db`/`moy-ag-redis`/`moy-ag-api` (Alembic `027_contract_schema`), runner Firefox `162.0` (`Seccomp=2`, `NoNewPrivs=1`). |
| 1 — Regularização SSOT (TCU) | PASS | Upload real do edital oficial TCU/AUFC 2025 (53 p., SHA-256 `96a62df7...e9b`) via `POST /api/v1/catalog/upload-notice`, verificação HTTPS ao vivo em `cdn.cebraspe.org.br`, snapshot `VALIDATED` (1 cargo, 16 disciplinas, 284+ tópicos, remuneração `R$ 26.159,01` validada), matrícula QA ativa e UI sem 422 (`m1_e2e_verify.log`, `m1-tcu-dashboard.png`). Correções em `catalog_pipeline.py` e `exam_notice_parser.py` (`37936b8`). |
| 2 — Infraestrutura de IA | PASS | Ollama/Qwen local (`concurso-ollama` via rede interna `moy-ai-shared-net`, sem exposição externa; `qwen2.5:7b-instruct-q4_K_M`, `qwen2.5:1.5b`, `bge-m3:latest`; frio `11488 ms`, quente `5225 ms`, timeout/recuperação validados), NVIDIA Nemotron 3.5 Lightning (`HTTP 200`, `889 ms`), fallback automático comprovado no orquestrador. NVIDIA Parse mantido `DEFERRED — ADIADO POR DECISÃO ESTRATÉGICA DO PROPRIETÁRIO`. |
| 3 — Guia de Estudo | PASS | Geração real sobre tópico SSOT validado (`HTTP 200`, `16018 ms`, `8814 B`), persistência em cache (`cached: true`, `38 ms`), isolamento multiusuário (`HTTP 404` para conta 2), renderização desktop e mobile sem overflow (`m3-guide-desktop.png`, `m3-guide-mobile.png`). |
| 4 — Tutor Virtual | PASS | Conversação real 2 turnos em `/api/v1/rag/query` (`HTTP 200`, `3263 ms` / `1392 ms`), histórico persistido (`2` registros), isolamento multiusuário (`0` registros na conta 2), guarda anti-alucinação ativa sem Qdrant, desktop e mobile validados (`m4-tutor-desktop.png`, `m4-tutor-mobile.png`). |
| 5 — API das Questões Pro | PASS | Plano `PRO` confirmado pelos cabeçalhos oficiais (`official_questions_limit=20000`, `official_questions_remaining=19964`, `R$ 39,90/mês`). Correção `QG-01` (`447d80f`): deduplicação sequencial efêmera em memória (60s) comprovada ao vivo (`requests_charged=0`, `questions_charged=0`, `cache_hit=true`, `10 ms`). Consumo total na homologação: **4/250 requisições** e **33/200 questões** (zero falhas). |
| 6 — Simulados Inteligentes | PASS | Simulado TCU criado, CSRF validado (`403` sem token, `200` com token), isolamento multiusuário (`404`), cálculo exato com gabarito conhecido comprovado no PostgreSQL (`19/23 = 82.6%`, `simulated_exam_attempts`), somado à evidência visual 30q ratificada (`retomada-ff/score.png`). |
| 7 — Sessões e Prova Didática | PASS | Sessão TCU com início, anotações e persistência após recarga comprovados em Firefox (`m7-session-reloaded.png`); Prova Didática ratificada com persistência após recarga (`gh-next-review/did.log`, `did-read.log`). |
| 8 — Reconciliação de Segurança | PASS | `e049dec` (`MOY-SEC-RIP-001`) confirmado ancestral direto do candidato (`32/32` arquivos presentes; ausente em produção `9c6657b`). Correção CSRF de uploads `32d7b86` reconciliada no candidato (`b719d20`). Produção mantida estritamente somente leitura. |
| 9 — Regressão e Qualidade | PASS | Backend: `361 passed` (pytest), `test_evidence_validation.py` `72 passed`, `test_question_gateway.py` `8 passed`, Alembic `027_contract_schema (head)`. Frontend: `tsc --noEmit` PASS, `eslint` PASS, `vitest` PASS, `next build` PASS. |
| 10 — Consolidação | PASS | Documentação, checkpoints, `SHA256SUMS` estático e commits incrementais publicados em `origin/feat/moy-rip-002-gh-antigravity`. Status comercial permanece **NO-GO** até auditoria independente do Codex e autorização do proprietário. |
