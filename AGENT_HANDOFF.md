## Ratificação integrada de 29/12/2026 UTC — publicação bloqueada

Base ebe27c5, par funcional de teste b7ff8f54e0ab5b431daa466cb15c30d2c238c497, branch integration/moy-plg-pci-4079a3a. Projeto Compose moy-commercial-integrated-024, sem portas publicadas. A API recriada manteve a rede externa moy-ai-shared-net declarada em compose.moy-candidate.yml. PostgreSQL, Redis e Qdrant próprios na rede privada. A imagem 62d6468 do candidato anterior e o rollback 27744d9 foram preservados.

| Imagem | ID |
| --- | --- |
| moy-backend-commercial-p0:b7ff8f5 | sha256:44ecd055e11df0633b009331c4477f8ebd33d41a6d1705f9a0cd1b1d31acc6b4 |
| moy-frontend-commercial-p0:b7ff8f5 | sha256:e4f51efed9137c1fdcf3f925ceed3cb4c829fb05722a02aa36b2caf3c47a756d |

Build único por componente, retorno 0. Next compilou com avisos de hooks, imagens e falha de correção automática do lockfile SWC. Ambos os BUILD_GIT_SHA conferidos. A sonda inicial buscava git_sha em /api/v1/health (KeyError). Sonda corrigida via stdin, SHA na raiz do backend. HTTP 200 para frontend, API, planos, Qdrant, Ollama (3 modelos) e LiteLLM. PostgreSQL 024_commercial_schema, Redis PING, PCI healthy (5 ferramentas sem drift) e Question Gateway autenticado via contagem sem consumir questões. Nenhuma cobrança ou alteração produtiva.

Testes integrados pelo serviço test do Compose, **109 passaram, 2 falharam, 19 avisos, nenhum skip**, saída 1. Os dois skips anteriores foram substituídos por testes com PostgreSQL privado e login de aluno sintético. A consulta de questões usa fixture transacional sintética, sem comprovar acervo oficial real. Sem autenticação /bancas retornou 401, autenticado 200. Passaram matriz trial, três planos, pausa, expiração, reativação, nove históricos, 12 perfis em quatro domínios, MFA nos três GETs corrigidos, isolamento dos simulados, TTL e concorrência das reservas BancaDNA. Respeitado Retry-After de cadastro. Sem atestado para todas as rotas legadas.

Bloqueios reproduzidos em banco descartável. test_board_rollback_if_finalization_fails persiste a questão antes do fechamento da reserva. test_provider_last_slot permite duas admissões para a última vaga do provedor simulado. A revisão automática recusou mudanças amplas em transações, concorrência e RBAC por risco de perda de dados, deadlock ou permissões indevidas. Necessária autorização específica e nova regressão. Parecer independente parcial, sem homologação global. Não promover este par.

Evidências em /home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/infra-access-20261229/ (health-final.json, results.log, network.log, identities.log, candidate.patch).

# MOY • Consolidação estrutural comercial • 29/12/2026 UTC

Worktree `/home/olyvyus/moy/staging/src-commercial-landing-p0`, branch `integration/moy-plg-pci-4079a3a`, base documental `0472f29`. A imagem em execução continua em `62d6468`. A nova cabeça do código é `024_commercial_schema`, filha direta da 023 imutável. A 024 completa só foi executada em PostgreSQL descartável. O candidato permanece na 023 com as correções diretas anteriores e as 20 validações abaixo. Nenhuma mudança em produção.

## Decisão e evidências do item 38

- A 024 amplia três títulos para text, protege questions.paper_id com ON DELETE SET NULL e normaliza a FK de usuário da BancaDNA. A construção limpa de 018 e 023 pode produzir duas FKs. Só se remove a cópia com nome automático após comparar definição e validade. Incompatibilidade ou histórico órfão interrompe a transação.
- Os 106 índices do reparo anterior estão mapeados em 38 tabelas. Nenhum repete PK. No estado anterior do candidato, 18 chaves já iniciavam B-trees compostos. Na construção limpa, 13 índices já existem (seis também cobertos por compostos), 12 outros têm prefixo suficiente e 81 são criados. No banco pré-corrigido são zero criações. A cobertura por prefixo vale para buscas pela primeira coluna. O custo pode ser diferente. Os objetos preexistentes permanecem.
- A lista de 20 constraints da 013 inclui seis FKs de snapshot, nove FKs de escopo e cinco CHECKs. Riscos incluem artefatos órfãos, mistura de edital, cargo ou disciplina, origem indevida e verificação documental inválida. Em staging, a contagem por predicado e antijunção encontrou zero violações. Duas FKs de questions cobriam oito linhas cada. As outras 18 regras incidiam em tabelas vazias. Após ensaio com rollback, apenas a validação dessa lista foi persistida, com as mesmas definições e contagens. A validação respeita MATCH SIMPLE e a semântica de NULL dos CHECKs. Não atesta qualidade pedagógica nem substitui os gatilhos da SSOT.
- Teste reproduzível na raiz com `timeout 150 bash backend/scripts/test_commercial_024.sh` usando as imagens locais postgres:16-alpine e moy-backend-commercial-p0:62d6468, código do checkout montado somente para leitura e rede externa ausente. Quatro cenários passaram. Incluem construção limpa, 023 legado, pré-corrigido e histórico inválido anterior à 013. Paridade funcional em 88 tabelas, 265 definições de constraints e 106 chaves. O autogenerate ainda reporta 139 diferenças brutas no limpo/legado e 127 no pré-corrigido. Preservar objetos SQL adicionais, índices equivalentes e salvaguardas. Não aplicar remoções automáticas.
- Antes de uma publicação autorizada, dimensionar a janela com cópia representativa e backup restaurável. A 024 é transacional. CREATE INDEX comum bloqueia escritas até o commit e ALTER TYPE exige bloqueio exclusivo. Os limites locais são 2 s de espera por bloqueio e 60 s por instrução. Em tabelas grandes, avaliar pré-criação concorrente fora da transação após revisão. A 024 reconhece chaves válidas já disponíveis. Não inferir ganho de desempenho a partir do staging vazio.
- O downgrade para 023 remove só índices e FK de prova criados e marcados pela 024. Preserva text, inclusive títulos maiores que 255, validações e FK canônica de usuário. Manter comentários de propriedade para a reversão. Os dois ciclos de downgrade e reupgrade preservaram os históricos sintéticos e OIDs de índices anteriores. Revisão independente sem impedimento para versionar localmente. Checklist mantido em 40/43.
- Evidências sanitizadas em `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/orm-024-20261229/`. Consultar RELATORIO.md, indices.csv, risk.json, risk-final.json, test4.log e SHA256SUMS. Os dois skips da rodada anterior continuam identificados no relatório. Nenhuma liberação comercial decorre desta revisão.

---

# MOY • Antigravity Rescue & Audit (pronto para auditoria Codex) • 28/12/2026

Misscat, `/home/olyvyus/moy/staging/src-commercial-landing-p0`
Branch `integration/moy-plg-pci-4079a3a`. Funcional anterior `27744d94391fbee15d2aee13b084a2a2b8480f9e`, checkpoint remoto anterior `ba8ea27a5373ac49b544181243d3e18dacc23e12`.
**SHA funcional vigente**: `62d64682c4ba0204948e2b8209a4a62a602889f3` (`62d6468`).
O commit deste arquivo é o checkpoint documental (`git log -1 --format=%H -- AGENT_HANDOFF.md`). Checklist único no final de `docs/commercial/MOY_HOMOLOGACAO_LANDING_E_MODAL.md` (**40/43 = 93,0%**).

## Imagens do par unificado (staging `:3061`, banco `moy_plg_4003620_test`) e rollback preservado
- **Candidato vigente (`62d6468`)**:
  - `moy-backend-commercial-p0:62d6468` `sha256:5aec3c0d55dbacda61a7e4aea4299424e4fc2c41414441e041abb7db9db66611`
  - `moy-frontend-commercial-p0:62d6468` `sha256:a6379ab49d14b803d579ed26730bd4fa993bec2c06eec134a6e4255e67dc2559`
- **Rollback preservado (`27744d9`)**:
  - `moy-backend-commercial-p0:27744d9` `sha256:4b1e56ee693c16990e4b61e98cecb23bec53a05170a20043040f4a28566435e1`
  - `moy-frontend-commercial-p0:27744d9` `sha256:a7d198741bf9a8529629dc27621ea61adf49987fb3e032b7dad6b3b68fc37767`

## Evidências sanitizadas e backup
- Backup somente leitura das alterações brutas do OpenCode (23 arquivos + patch + migração 023): `/home/olyvyus/moy/staging/backups/opencode-rescue-20261228T161159`.
- Evidências desta rodada: `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/` (`backend-regression-10suites.log`, `candidate-62d6468-health.json`, `candidate-62d6468-services.log`, `item34-a11y-62d6468.log`).
- Backend regressão (10 suítes — comercial, trial, entitlements, contratos, segurança B1, MCP PCI, Question Gateway, BancaDNA, Intelligence Engine, assinaturas): `125 passed, 1 skipped, 0 failed`.
- Frontend: `tsc --noEmit` limpo, Vitest `54 passed`, `next build` concluído, Playwright Item 34 `ITEM34_A11Y_FAILURES=0`.
- Migração `023_banca_question_user` (cabeça única sobre `022_moy_mcp_gateway`): validada em banco PostgreSQL descartável (`upgrade`, histórico com `NULL`, FK `ON DELETE SET NULL`, índice, ORM, `downgrade` preservando dados, re-`upgrade`). Não aplicada em produção.
- Container temporário `moy-qa-test-20261228-api` removido; produção, MCP PCI, Question Gateway, Olivio AI e Dona Gata preservados intactos.

## Pendências restantes (para revisão Codex e autorização de produção)
1. **Item 40 (PENDENTE)**: `ABACATEPAY_CHECKOUT_PUBLIC_KEY` ausente no runtime `moy-prod-backend` (cartão desativado por padrão). Antes de publicar em produção, reconciliar chaves no painel AbacatePay (sem expor valores), confirmar existência/hash/vigência da versão `1.0-MOY` no banco produtivo e plano de rollback.
2. **Item 42 (BLOQUEADO)**: Deploy produtivo e venda/liquidação real exigem autorização explícita separada.
3. **Item 43 (BLOQUEADO)**: Monitoramento 72h pós-publicação depende do item 42.
