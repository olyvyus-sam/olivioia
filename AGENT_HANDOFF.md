# MOY • Operação D2.4 — Transferência para OpenCode e preparação da revisão independente • 30/12/2026

**NO-GO comercial mantido. Checklist em 40/43 (93,0%). Sem push, sem merge em `main`, sem alteração em produção, sem cobrança/estorno real, sem ativação de documentos jurídicos reais, sem dados reais e sem flexibilização de MFA/CSRF/RBAC.**

- **Worktree:** `/home/olyvyus/moy/staging/src-commercial-landing-p0`
- **Branch:** `integration/moy-plg-pci-4079a3a`
- **SHA inicial da retomada:** `583b121d863ad5f568cd04ec1ebda5ef47284308`
- **SHA funcional final:** `e3012a38470e1f08b3daba54a628ad74a05e5b90` (`e3012a3`)
- **Candidato jurídico anterior reaproveitado:** `9213a78067eedf38640e14b297496c5c232149b5` (`9213a78`)
- **Commit de volume persistente:** `583b121d863ad5f568cd04ec1ebda5ef47284308` (somente `compose.moy-candidate.yml`: volume `contracts` em `/app/storage/contracts`)
- **Commit documental desta retomada:** obter com `git log -1 --format=%H -- AGENT_HANDOFF.md`
- **Evidências consolidadas:** `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/d23-executable-20261230/d24/` (`EVIDENCE_MANIFEST.md`, `SHA256SUMS`, logs de build/regressões/persistência/ratificação jurídica/executável)
- **Documentos consolidados:** `docs/commercial/MOY_HOMOLOGACAO_D2_3_D2_4.md`, `docs/commercial/MOY_D2_1_MATRIZ_SANEAMENTO.md`, `docs/commercial/MOY_HANDOFF_CODEX_D2_4.md`, `docs/commercial/MOY_HOMOLOGACAO_LANDING_E_MODAL.md`

## Auditoria independente final D2.4 — 30/12/2026

**Parecer: D2.4 ratificada com ressalvas documentais; NO-GO comercial mantido (40/43 — 93,0%).** Auditoria independente sobre `e3012a3` (funcional), `583b121` (volume) e `b95dae5` (docs), sem alteração de código, produção, cobrança real, publicação ou push/merge. Evidências originais `d24/` preservadas (72/72 OK em `sha256sum -c SHA256SUMS`); auditoria complementar em `d23-executable-20261230/d24-audit-independent/`.

**Verificação objetiva (17 itens):**
1. Worktree limpo em `b95dae5`, branch `integration/moy-plg-pci-4079a3a`, sem stash.
2. Imagens executadas `e3012a3` com OCI revision/digests e `BUILD_GIT_SHA` = `e3012a38470e1f08b3daba54a628ad74a05e5b90`; `583b121` altera somente compose (volume) e `b95dae5` somente documentação. `GIT=583b121` no log executável é coerente com a ordem dos commits.
3. 72 evidências íntegras (`SHA256SUMS` RC=0; todos os 73 arquivos cobertos, exceto o próprio `SHA256SUMS`).
4. Quatro regressões: 4/4 passed, rc=0 (3 paramétricos de prévia + seed inativo), fixtures legítimas sem remoção de assertions.
5. 34/34 passed, rc=0 nos 3 arquivos impactados (9 B1 + 7 D21 + 18 pricing/contrato).
6. Fixtures: documentos sintéticos aprovados explícitos com `assert checkout`/SHA; `_FakeSeedDb.scalar()` valida `contract_templates ... FOR UPDATE`; B1 CSRF continua exigindo `CSRF_TOKEN_INVALID`; sem enfraquecimento.
7. Documento exibido/ativo/hash/aceite: consentimento com identificador MOY/SHA, par antigo 409, prévia com digest e 3 anexos/hashes, `contract_acceptances` com digest/versão, contrato histórico preservado após rotação, três anexos históricos verificados no banco e no PDF.
8. Ativação contratual: `has_publication_approval` por SHA exato; rascunhos/marcadores/hash divergente rejeitados; compose candidato com `PAYMENTS_ENABLED=false`, `CHECKOUT_ENABLED=false`, `MOY_CONTRACT_ACTIVE=false`.
9. Documentos históricos preservados (`1.0` arquivado, `1.1-MOY-DRAFT` e `1.0-MOY-DRAFT` em draft, versões arquivadas imutáveis; diffs documentais apenas aditivos).
10. Segurança: MFA/TOTP/replay/B1 9/9, RBAC readonly/escritor, CSRF fail-closed para MOY sem `ALLOWED_ORIGINS`, `extra="forbid"` 422, origem não listada 403.
11. Cancelamento/idempotência/reembolso: 7/7 D21, chave única/idempotente, reembolso apenas manual por `finance:refund`, sem estorno automático; nenhuma cobrança real.
12. Persistência: **achado documental baixo/médio** — no ciclo original `d24/`, o artefato no volume tem mtime `08:37:49.305Z`, ~1,1 s antes de `persistence-before.json` (contrato criado `08:26:46Z`); houve restauração manual do backup (mesmo SHA `56cb8626…`) antes da medição inicial, portanto o par antes/depois original prova sobrevivência do arquivo já no volume, mas não sozinho o ciclo completo de geração pelo app. **Teste adicional independente executado** na stack isolada com simulador: novo contrato real do ponto de vista da aplicação (`MOY-2026-000002`, PDF `6390021e…`, gerado com idade 0 s no volume), recriação exclusiva do backend (`5bcaf84b…` → `43d921f5…`), novo download autenticado 200 com SHA idêntico, mtime/tamanho preservados e isolamento peer 404/404; `d24-audit-independent/full-cycle-persistence-audit.*`. Lacuna de evidência original suprida; recomenda-se wording preciso na documentação histórica.
13. Isolamento entre assinantes: peer 404/404 em metadados/PDF de contrato alheio, inclusive após recriação.
14. Três anexos contratuais íntegros (conteúdo/hash no banco e embutidos no contrato/PDF).
15. Volume persistente: `contracts:/app/storage/contracts` em `compose.moy-candidate.yml` (`583b121`), `docker compose config` RC=0, mount confirmado no container.
16. Saúde degradada: apenas `ollama` inacessível deliberadamente (`http://ollama-disabled.invalid`) e `mcp` disabled; `api`, `database`, `redis`, `qdrant`, `moy_mcp_pci` saudáveis — limitação do isolamento, não defeito de produto.
17. Identidade MOY: home sem menções Olívio AI, `BRAND_NAME=MOY`, identificadores MOY em documentos/contratos.

**Achados não bloqueantes:**
- `d24/backend-after-id.txt` está inconsistente: registra container `8fb4d9a2…`/imagem `sha256:3b761e2b…`, enquanto o after real é `5bcaf84b…`/`sha256:db2fd232…` (correto em `containers-after-recreate.txt` e inspeção ao vivo). Evidência redundante; não alterar arquivo já hasheado, corrigir em rodada futura.
- Observação jurídica a confirmar: o contrato aceito pelo assinante sintético tem `contract_acceptances`/versões/hashes, mas o usuário pré-existente não possui linhas próprias em `user_legal_acceptances`; confirmar com jurídico se o aceite do contrato com anexos embutidos supre o aceite separado de Termos/Privacidade para usuário pré-existente.

**Pareceres separados:**
- **GO técnico do código:** GO (`e3012a3` + `583b121`); nenhum defeito funcional comprovado.
- **GO executável:** GO no escopo isolado/teste (migração `025_cancellation_requests`, 115 tabelas, imagens correspondentes, stack/health/volumes); não cobre produção.
- **GO segurança:** GO para o escopo testado (MFA/CSRF/RBAC/fail-closed/isolamento/`extra=forbid`); sem validação de MFA/credenciais produtivas.
- **GO financeiro em ambiente de teste:** GO para simulação (cancelamento idempotente, reembolso manual simulado, sem liquidação/estorno real).
- **Pendências jurídicas:** aprovação/revisão dos textos comerciais e contrato reais, decisão sobre Termos/Privacidade comerciais e aceite de usuário pré-existente; sem parecer jurídico formal desta auditoria.
- **GO comercial:** **NO-GO mantido** — itens 40 (pendente), 42 e 43 (bloqueados) seguem sob decisão/autorização do proprietário.

**Ratificação:** conclusão técnica D2.4 ratificada com a ressalva de que a evidência original de persistência não demonstrava sozinha o ciclo completo de geração; o teste independente adicional comprovou o ciclo completo. Rollback documental: `git revert` do commit documental de auditoria. Sem alteração de código funcional.

## Estado recuperado e preservado

- HEAD `583b121`; worktree limpo (sem staged/unstaged/untracked rastreado, sem stash). Alterações auxiliares fora do Git preservadas (`.d24-private/`, compose/nginx candidates não rastreados).
- Processos/containers preservados: stack isolada `moy-d24-legal` migrou de `9213a78` para `e3012a3` mantendo volumes `moy-d24-legal_db` e `moy-d24-legal_contracts`; demais pilhas (`moy-d23-a007ec8`, `moy-commercial-authz-024`, `moy-commercial-integrated-024`, produção) não foram alteradas. Nenhum comando destrutivo/descarte.

## Atividades concluídas

1. **Build (A):** builds de `e3012a3` já concluídos com `.rc = 0` para backend e frontend; imagens reaproveitadas sem rebuild. Tags/IDs/OCI/digests confirmados:
   - backend `moy-backend-commercial-p0:e3012a3` = `sha256:db2fd23293d2f55d9de78e96bf6ba34975a4b7e630b24d1f6ca1310c80675e68`
   - frontend `moy-frontend-commercial-p0:e3012a3` = `sha256:dad14e792351fabb1c4540edf283644792c6e6d6ed123ea65003fe41f4e1fa12`
   - `ORG.opencontainers.image.revision` e `BUILD_GIT_SHA` = `e3012a38470e1f08b3daba54a628ad74a05e5b90`.
2. **Quatro regressões (B):** falhas em `test_moy_commercial_pricing_contract.py` (3 casos paramétricos de prévia + 1 seed inativo). Fixtures de `e3012a3` revisadas: documentos aprovados sintéticos explícitos e `_FakeSeedDb.scalar()` com assert de `contract_templates ... FOR UPDATE`; sem afrouxar segurança/assertions. Resultado no candidato final: **4/4 passed, 0 failed (19 warnings)**. Três arquivos impactados (`test_b1_security_homologation.py`, `test_d21_legal_governance_cancellation.py`, `test_moy_commercial_pricing_contract.py`): **34 passed, 0 failed** com source frontend same-SHA read-only.
3. **Persistência (C):** PDF sintético preservado `.d24-private/pdf-backup/Contrato_MOY_MOY-2026-000001.pdf`, SHA-256 original `56cb8626fd91d535ffcdef4124a70333a886435ac88319d448457b528c6ec7ec`. Fluxo autenticado confirmado; recriação exclusiva do backend com volume `moy-d24-legal_contracts` preservado; novo download autenticado 200 com hash idêntico; três anexos íntegros; outro assinante negado 403/404. Nota de transparência: o `d24/compose.yml` auxiliar (gerado antes de `583b121`) não montava o volume; o harness foi alinhado ao commit `583b121`, o PDF foi restaurado do backup preservado (mesmo hash) e o ciclo antes/depois foi revalidado com sucesso. O compose versionado em `583b121` foi validado com `docker compose config` (RC=0).
4. **Ratificação jurídica (D):** diff `9213a78..e3012a3` revisado (mais restritivo: `extra="forbid"`, CSRF MOY fail-closed sem `ALLOWED_ORIGINS` explícito, aceite MOY exige documentos verificados, UI exibe identificador/SHA, teste B1 ajustado; `583b121` só volume). Checks direcionados na stack final (`legal-ratification-e3012a3.log`, RC=0): correspondência exibido/ativo/hash, par antigo 409, prévia com digest e 3 anexos/hashes, digest adulterado 409, versão inexistente 409, campo extra 422, publicação sem MFA/role/CSRF/origem 403, versão ativa imutável 409, contrato histórico preservado. Verificações anteriores de `9213a78` reaproveitadas.
5. **Executável (E):** stack isolada `moy-d24-legal` executa `e3012a3`; migrator exit 0; `alembic_version=025_cancellation_requests`; 115 tabelas; PostgreSQL saudável; Redis PONG; Qdrant `all shards are ready`; guard `/`, `/planos`, `/register`, `/api/v1/health` 200; home MOY sem menções Olívio AI; API/frontend integrados. Saúde global `degraded` apenas por `ollama` deliberadamente inacessível e `mcp` desligado no isolamento; `api`, `database`, `redis`, `qdrant`, `moy_mcp_pci` saudáveis.

## Testes reaproveitados

Fluxo jurídico Firefox ponta a ponta, correspondência de documentos/hashes, aceite contratual, PDF com três anexos, invalidação por versão, hash adulterado, documento inexistente, ativação sem aprovação, MFA/CSRF/RBAC, cancelamento, consulta administrativa, isolamento, idempotência concorrente, reembolso manual simulado, frontend (tsc/vitest 59/next build), migração PG16 025 e QA legal D2.4 em `9213a78` (setup/negative/rotate/browser). Não repetidos salvo impacto das alterações.

## Riscos remanescentes e pendências do proprietário

- **Itens 40 (PENDENTE), 42 e 43 (BLOQUEADOS)** inalterados: configuração/MFA de admins em PROD, aprovação jurídica/versão contratual e Termos/Privacidade comerciais, chave pública AbacatePay da conta correta em cofre, autorização de backup restaurável e ensaio `021→024` em clone protegido, publicação produtiva por digest, ativação comercial/piloto com liquidação real e monitoramento 72 h.
- Ollama/MCP fora do escopo integrado do isolamento; geração de IA/MCP não testada.
- Persistência validada para recriação isolada do backend; não houve destruição de volume nem teste de produção.
- Revisão independente do Codex obrigatória; este registro não homologa a própria implementação.

## Reprodução, rollback e revisão independente

- Procedimentos reproduzíveis e rollback completos em `docs/commercial/MOY_HOMOLOGACAO_D2_3_D2_4.md`; handoff específico do Codex em `docs/commercial/MOY_HANDOFF_CODEX_D2_4.md`; matriz D2.1 em `docs/commercial/MOY_D2_1_MATRIZ_SANEAMENTO.md`.
- Rollback documental: `git revert` do commit documental. Rollback de aplicação isolada: imagens `9213a78`/`ae29fb0` preservadas, mantendo schema 025 e volumes; nunca remover volumes. Produção intocada.

---

# MOY • Operação MOY-D2.1 — Continuidade Emergencial (Pronto para Homologação Independente do Codex) • 29/12/2026

**NO-GO comercial mantido. Checklist comercial mantido em 40/43 (93,0%). Sem push, sem merge em `main`, sem alteração em produção, sem cobrança ou estorno real, sem ativação de contratos/políticas jurídicas e sem flexibilização de MFA/CSRF/RBAC.**

- **Worktree:** `/home/olyvyus/moy/staging/src-commercial-landing-p0`
- **Branch dedicada:** `integration/moy-plg-pci-4079a3a` (`origin/integration/moy-plg-pci-4079a3a` permanece em `5f53ecb`; `main` inalterada)
- **SHA funcional anterior:** `116c18b03990bde17802259ca906b1c672f800a7` (`116c18b`)
- **Último commit documental anterior:** `4bf8b76` (`docs(moy): add D2 legal document review and draft proposals`)
- **Novo SHA funcional MOY-D2.1 (local):** `a007ec8993b33793381bd52be04e4986ea4a03ed` (`a007ec8`)
- **Snapshot imutável das alterações pré-existentes do OpenCode (antes de qualquer intervenção):** `/home/olyvyus/moy/staging/backups/opencode-d21-snapshot-20261229/` (`git-status.txt`, `uncommitted.patch`, `untracked.tar.gz`, `SHA256SUMS`)
- **Evidências sanitizadas desta rodada (com `SHA256SUMS`):** `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/d21-continuity-20261229/` (`frontend-validation.log`, `backend-regression-7suites.log`, `pg16-migration-025.log`, `SHA256SUMS`)

## 1. Estado encontrado antes da intervenção (OpenCode interrompido por limite)

- Branch `integration/moy-plg-pci-4079a3a` em `4bf8b76`, com **39 arquivos modificados** (unstaged) e **7 arquivos novos não rastreados** (`025_cancellation_requests.py`, `cancellation_service.py`, `commercial_rules.py`, `legal_documents.py`, `test_d21_legal_governance_cancellation.py`, `politica-de-cancelamento-e-reembolso/page.tsx`, `d21-legal-commercial.test.ts`). Nenhuma alteração staged, nenhum stash, nenhum container ou migração interrompida.
- Todo o trabalho do OpenCode foi preservado integralmente (snapshot gravado antes de qualquer edição).

## 2. Correções e validações executadas pelo Antigravity (continuidade MOY-D2.1)

1. **Bug crítico corrigido em PostgreSQL 16 (`backend/app/services/privacy_service.py`):** `ensure_privacy_schema()` executava `ALTER TABLE user_legal_acceptances ALTER COLUMN document_version TYPE VARCHAR(32)` antes de `CREATE TABLE IF NOT EXISTS user_legal_acceptances`, causando `UndefinedTableError` em banco limpo. Ordem corrigida e coluna criada já como `VARCHAR(32)`.
2. **Eliminação dos remanescentes públicos obsoletos (`olivio.com.br` / `"Moy IA"`) — Diretriz Permanente de Identidade:** atualizados `frontend/src/app/concurso/[id]/page.tsx`, `frontend/src/lib/landing-seo.ts`, `frontend/src/lib/landing-types.ts`, `frontend/src/app/sitemap.ts`, `frontend/src/app/robots.ts` (incluindo `/politica-de-cancelamento-e-reembolso` em `PRIVATE_DISALLOW`) e `frontend/src/lib/tracking.ts`. Documentos históricos (`legal-documents.ts`, `1.0-MOY`, `assinatura-padrao`) preservados intactos.
3. **Reforço de testes de segurança e identidade:** adicionados testes de bloqueio `HTTP 409 UNRESOLVED_DRAFT_MARKERS` na publicação de documentos com marcadores `{{...}}`/`[DEFINIR`, verificação explícita de `require_admin_user(...)` (RBAC+MFA) em todas as novas rotas admin de `privacy.py` e `contracts.py`, e regressão de ausência de `olivio.com.br`/`Moy IA` em rotas/SEO públicos.
4. **Validação completa em ambiente isolado:**
   - **Frontend:** `tsc --noEmit` (EXIT=0), `vitest run` (**10 arquivos / 59 passed, 0 failed**), `next build` (EXIT=0).
   - **Backend (7 suítes `--network none`):** **95 passed, 0 failed, 0 skipped** (`test_d21_legal_governance_cancellation.py`, `test_moy_commercial_pricing_contract.py`, `test_moy_native_quote.py`, `test_finance_risk_regressions.py`, `test_b1_security_homologation.py`, `test_commercial_trial_golive.py`, `test_trial_and_subscriptions.py`).
   - **PostgreSQL 16 descartável (`pg16-migration-025.log`):** `alembic upgrade head` (`001 -> 025_cancellation_requests`), `alembic downgrade 024_commercial_schema`, `alembic upgrade head`, mais exercício real (`PG16_D21_ALL_PASSED`) de `ensure_privacy_schema`, 3 rascunhos jurídicos `draft`, preservação do SHA-256 de `1.0-MOY` (`b82d4f10…`), seed `1.1-MOY-DRAFT` como `draft`, criação idempotente de cancelamento/arrependimento CDC, aprovação administrativa e registro de reembolso manual controlado (sem estorno automático).

## 3. Pendências reais (bloqueios de decisão do proprietário / revisão jurídica / homologação Codex)

- **Não alterar nem publicar ainda:** rascunhos `1.1-MOY-DRAFT` (contrato, termos, privacidade) e `1.0-MOY-DRAFT` (cancelamento e reembolso) permanecem `draft`/`noindex` com bloqueio técnico `409 UNRESOLVED_DRAFT_MARKERS` até aprovação do proprietário e revisão jurídica (D2).
- **Canais externos pendentes de homologação:** `suporte@moy.ia.br`, `privacidade@moy.ia.br` e WhatsApp não são publicados em UI/documentos enquanto não houver confirmação de recebimento e responsável.
- **Inventário de IA e exclusão de conta:** definição final pelo proprietário/jurídico dos provedores de IA ativos em produção, retenção/transferência internacional, DPO e escopo de anonimização além de `users`.
- **Reconstrução do par de imagens staging (`a007ec8`) e homologação independente:** próximo passo é a revisão independente do Codex sobre o diff `4bf8b76..a007ec8`, validação das evidências em `d21-continuity-20261229/SHA256SUMS` e eventual rebuild do par staging (se autorizado) antes de qualquer decisão comercial (Itens 40, 42, 43 mantidos pendentes/bloqueados).

---

# Painel consolidado de decisões do proprietário e preparação final — 29/12/2026

**NO-GO comercial mantido. 40/43. Nenhuma ação em produção, cobrança, cópia de dados reais, push ou merge nesta rodada.** Material preparado para revisão independente do Codex.

## 1. Requisitos precisos dos itens 40, 42 e 43

- **Item 40 (PENDENTE — configuração produtiva e prontidão operacional)**: configurar em produção os requisitos ainda ausentes (chave pública de checkout da conta correta, privilégios/MFA dos administradores, versão contratual `1.0-MOY` e flag associada), executar backup restaurável, ensaiar `021 -> 024` em clone autorizado e protegido do banco produtivo, publicar o par aprovado por digest com validação, definir reversão, e realizar venda piloto com conciliação financeira comprovada. Depende de decisões/autorizações do proprietário.
- **Item 42 (BLOQUEADO — autorização explícita)**: autorizar a publicação/deploy produtivo, a ativação comercial e a venda piloto com liquidação real (inclui flags de pagamento/cartão e janela de manutenção). Não iniciar sem autorização específica.
- **Item 43 (BLOQUEADO — pós-publicação)**: cumprir 72 horas reais de monitoramento após o Item 42, com métricas, incidentes, conciliação e critérios de saída/interrupção definidos neste documento. Só inicia após publicação autorizada.

## 2. Painel de decisões do proprietário

| ID | Decisão | O que autorizar | Por que é necessário | Alternativas | Recomendada | Riscos | Reversão |
|---|---|---|---|---|---|---|---|
| D1 | Privilégios e MFA dos admins em PROD | Regularizar MFA das 3 contas admin e atribuir `AdminRoleAssignment` explícito e mínimo (superadmin restrito ao proprietário; demais perfis por função) | Hoje 3 superadmins e só 1 com MFA confirmado; fail-closed torna admin sem atribuição `readonly` e bloqueia operação/auditoria | (a) manter como está; (b) reduzir superadmins e exigir MFA para todos; (c) criar contas segregadas | (b) menor privilégio + MFA obrigatório para todos os admins ativos | Bloqueio operacional se atribuição errada; perda de acesso se TOTP/recovery não guardados; mudança de papéis exige auditoria | Remover/reatribuir `AdminRoleAssignment` via trilha auditada e reemitir MFA; manter recovery codes do proprietário; nunca remover proteção MFA |
| D2 | Contrato `1.0-MOY` e documentos legais | Aprovar o texto do Contrato Eletrônico de Assinatura `1.0-MOY` (hash `b82d4f10…`), Termos de Uso MOY e Política de Privacidade MOY; confirmar versão comercial aplicável e canal de suporte | Produção tem outra versão MOY vigente e não possui `1.0-MOY`; aceite comercial precisa de texto aprovado, hash íntegro e documentos compatíveis com a fase comercial | (a) manter versão vigente; (b) publicar `1.0-MOY` como nova versão ativa preservando a anterior; (c) editar o texto antes de publicar | (b) publicar `1.0-MOY` somente após aprovação jurídica e revisão da compatibilidade dos Termos/Privacidade institucionais com a abertura comercial | Texto institucional atual afirma que checkout/assinaturas estão indisponíveis; divergência legal se vender sem atualizar Termos/Privacidade; sobrescrever versão vigente quebra histórico/aceites | Reativar versão anterior (nunca sobrescrever), suspender novas contratações e preservar aceites/histórico; se `1.0-MOY` ainda não publicada, manter rascunho |
| D3 | Conta/chaves do gateway de pagamento | Autorizar verificação da conta AbacatePay PROD e provisionamento em cofre de `ABACATEPAY_CHECKOUT_PUBLIC_KEY`, `ABACATEPAY_API_KEY`, `ABACATEPAY_PUBLIC_KEY`, `ABACATEPAY_WEBHOOK_SECRET` e IDs de produto da conta correta | Chave pública de checkout ausente em PROD (cartão desativado); vínculo da conta e entrega produtiva não comprovados; segredo exposto/errado impede webhook ou gera fraude | (a) manter gateway bloqueado; (b) validar conta/chaves em cofre e habilitar só PIX no piloto; (c) habilitar PIX+cartão de uma vez | (b) validar conta PROD, chaves e webhook sem expor valores, manter `MOY_CARD_SANDBOX=false` e `MOY_CARD_PRODUCTION_ENABLED` desligado até decisão específica | Chave de outra conta/sandbox; vazamento de segredo; webhook rejeitado; cobrança em ambiente errado; cartão habilitado sem aprovação | Restaurar configuração anterior (chaves removidas/anteriores do cofre), desligar `PAYMENTS_ENABLED`/`CHECKOUT_ENABLED`, manter recepção de webhooks e reconciliar pendências; nunca imprimir segredos |
| D4 | Clone protegido do banco produtivo para ensaio `021 -> 024` | Autorizar cópia protegida e temporária do dump produtivo para ambiente isolado, com base legal LGPD, acesso restrito, criptografia e destruição ao final | Ensaio sintético já passou, mas a decisão final exige comprovar migração/restauração sobre clone representativo do banco produtivo sem tocar produção | (a) aceitar somente ensaio sintético; (b) clone protegido integral; (c) clone com minimização/pseudonimização de dados não essenciais | (b)/(c) clone protegido e isolado, com menor exposição possível e prazo curto | Vazamento de dados pessoais; cópia em host/rede errada; retenção indevida; divergência de permissões/volume | Revogar acessos, destruir clone e cópias temporárias com registro, preservar somente evidências sanitizadas/hashes; produção intocada |
| D5 | Backup, migração `021 -> 024` e publicação por digest | Autorizar janela, backup restaurável, ensaio no clone, migração produtiva e publicação das imagens por digest aprovado | Produção está em `021_b5_contracts_parity`; o candidato validado está em `024_commercial_schema`; publicação por digest evita tag móvel e permite rollback rastreável | (a) adiar; (b) migrar com backup e janela curta; (c) migrar em etapas com réplica/leitura | (b) com backup verificado em clone, janela comunicada, locks limitados e critérios de interrupção | Bloqueio de escrita por `ALTER TYPE`/`CREATE INDEX`; falha parcial; imagem errada por tag; perda de dados sem backup válido | Aplicar par anterior por digest compatível com o esquema e reconciliar webhooks/pendências; se necessário restaurar backup previamente validado em clone, nunca sobre dados vivos sem procedimento aprovado |
| D6 | Abertura comercial e venda piloto (Item 42) | Autorizar publicação/ativação comercial e uma venda piloto real controlada, com plano, método, valor, conta/cartão e responsável definidos | Checklist exige publicação autorizada e venda com liquidação/conciliação real; nada disso pode ocorrer sem autorização expressa | (a) manter NO-GO; (b) piloto único PIX; (c) piloto PIX+cartão | (b) uma venda PIX autorizada primeiro; cartão somente após decisão separada e validação da conta/chaves | Cobrança indevida; acesso sem pagamento; falha de webhook; divergência de tarifa/líquido; exposição de dados; cartão habilitado sem aprovação | Interromper vendas por flags, manter webhooks ativos, estornar somente com autorização, reconciliar pagamentos/aceites e voltar ao par anterior por digest |
| D7 | Monitoramento de 72 horas (Item 43) | Autorizar início da janela após piloto aprovado, definindo responsável, canal de incidentes e relatórios | Item 43 exige 72 h reais de observação pós-publicação; sem responsável/canal definido a janela não é auditável | (a) iniciar imediatamente; (b) iniciar somente após critérios de saída do piloto; (c) estender janela | (b) iniciar após piloto conciliado, com checkpoints 0–2 h, 24 h, 48 h e 72 h | Incidente sem resposta; expansão prematura; janela sem evidência; rollback tardio | Encerrar janela por decisão do proprietário, congelar vendas/expansão, preservar logs e executar plano de reversão |

## 3. Versão contratual `1.0-MOY` e documentos para aprovação

- **Contrato `1.0-MOY`**: definido em `backend/app/services/contracts_service.py` (`build_moy_v1_contract_template`, `STANDARD_CONTRACT_MOY_V1_TEMPLATE`, `seed_moy_contract_version`), título “Contrato Eletrônico de Assinatura — MOY (Minuta 1.0-MOY)”, template `assinatura-padrao-moy`, SHA-256 de referência **`b82d4f10fa16904b825cea3d4c525af1415837c800112ad4db91d62c2d0ed349`**. O seed valida hash e recusa sobrescrever versão divergente; preserva o template histórico da Moy IA. Produção ainda não possui essa versão (outra versão MOY vigente).
- **Termos de Uso — MOY (1.0-MOY Institucional)**: `frontend/src/lib/legal-documents-moy.ts` (`MOY_TERMS_OF_USE_DOC`), página `/termos-de-uso-moy`; marcado “Minuta para aprovação — 21/12/2026”, com canais de suporte pendentes de confirmação e texto de fase institucional que declara checkout/assinaturas indisponíveis.
- **Política de Privacidade — MOY (1.0-MOY Institucional)**: mesmo arquivo (`MOY_PRIVACY_POLICY_DOC`), página `/politica-de-privacidade-moy`; também marcada como minuta, com canal de privacidade pendente e declaração de recursos comerciais inativos.
- **Atenção jurídica**: antes da venda comercial, o proprietário deve aprovar o Contrato `1.0-MOY` e decidir se os Termos de Uso/Política de Privacidade institucionais serão substituídos/complementados por versão comercial que descreva checkout, assinatura, pagamento, cancelamento/reembolso, operadores de pagamento/IA e data de vigência. Não publicar `1.0-MOY` em produção nem ativar flag sem essa aprovação e sem conferir o hash no banco produtivo.

## 4. Procedimento de MFA e privilégios administrativos em PROD (NÃO executado)

1. **Inventário e aprovação**: em leitura restrita, listar contas admin ativas, papéis e `AdminRoleAssignment` (sem imprimir senhas/segredos); proprietário define quem permanece superadmin e quais papéis mínimos os demais recebem.
2. **Atribuição explícita**: inserir/ajustar `AdminRoleAssignment` pela via administrativa auditada (motivo registrado), garantindo que nenhuma conta operacional fique `readonly` por esquecimento e que `superadmin` fique restrito ao necessário. Preservar trilha de auditoria.
3. **MFA**: com a conta em sessão administrativa válida, executar `/api/v1/auth/admin/mfa/setup` e confirmar com TOTP via `/api/v1/auth/admin/mfa/confirm` (ou fluxo equivalente em `/gestao`); armazenar códigos de recuperação em cofre offline do proprietário, sem log/commit. Validar que login admin exige MFA e que `X-CSRF-Token` continua obrigatório nas mutações.
4. **Prova funcional**: verificar 200 em rotas permitidas ao papel, 403 em permissão ausente e 403 para estudante/token sem escopo; não usar conta sintética em produção além do mínimo aprovado.
5. **Rollback**: reatribuir/remover `AdminRoleAssignment` com motivo e auditoria; manter os códigos de recuperação fora do sistema; não desativar MFA nem conceder permissões amplas como solução de contorno.

## 5. Procedimento de verificação da conta do gateway (NÃO executado; sem expor credenciais/cobranças)

1. **Inventário sem segredos**: registrar somente presença/ausência e origem dos nomes `ABACATEPAY_API_KEY`, `ABACATEPAY_PUBLIC_KEY`, `ABACATEPAY_CHECKOUT_PUBLIC_KEY`, `ABACATEPAY_WEBHOOK_SECRET`, `ABACATEPAY_PRODUCT_TRIMESTRAL/SEMESTRAL/ANUAL`, além de marcador PROD e endpoint configurado. Nunca imprimir valores, tokens, cookies ou corpo de resposta sensível.
2. **Conferência no painel AbacatePay (PROD)**: proprietário confirma conta/CNPJ/domínio, ambiente de produção, URL de webhook, produtos e IDs correspondentes aos 3 planos e método de recebimento; registrar data/hora e evidência sanitizada.
3. **Provisionamento seguro**: injetar as chaves da conta correta diretamente do cofre no runtime de produção, sem shell history/arquivo versionado; manter `MOY_CARD_SANDBOX=false` e `MOY_CARD_PRODUCTION_ENABLED=false` até decisão específica. Validar apenas com chamada de leitura/identidade permitida ao provedor ou verificação local de configuração; **não criar cobrança, assinatura ou PIX** nesta etapa.
4. **Webhook**: confirmar segredo alinhado ao painel e que o pré-check de ambiente rejeita `devMode=true` em PROD; testar validação HMAC em ambiente isolado com payload sintético, sem enviar evento real nem cobrança.
5. **Rollback**: restaurar a configuração anterior do cofre/runtime, manter ou desligar flags de pagamento conforme decisão, preservar endpoint de webhook e reconciliar qualquer evento pendente; registrar apenas presença/resultado, nunca segredos.

## 6. Roteiro de ensaio `021 -> 024` em clone autorizado e protegido (NÃO executado; sem acesso ao banco produtivo nesta etapa)

1. **Governança e proteção**: obter autorização específica, base legal LGPD, lista nominal de operadores, host/ambiente isolado sem portas públicas, disco cifrado, rede privada, credenciais próprias e prazo de retenção/destruição. Minimizar dados pessoais não necessários à prova de migração; não copiar para worktree, repositório, e-mail ou evidências.
2. **Backup restaurável**: gerar `pg_dump -Fc` do clone/banco autorizado com `umask 077`, arquivo cifrado, checksum SHA-256 e cópia off-host protegida; testar `pg_restore --list` sem restaurar sobre produção. Registrar apenas metadados sanitizados (tamanho, hash, data).
3. **Isolamento do ensaio**: criar projeto/volume PostgreSQL 16 descartável e rede interna exclusiva; montar imagens/código somente leitura; `PAYMENTS_ENABLED=false`, `CHECKOUT_ENABLED=false`, `PAYMENT_PROVIDER=none`, URLs externas bloqueadas, sem credenciais produtivas, sem rede compartilhada.
4. **Integridade da restauração**: restaurar o dump no PostgreSQL descartável; confirmar revisão `021_b5_contracts_parity`, contagem de tabelas/linhas-chave, catálogo/constraints/índices e amostras de integridade sem expor dados; comparar com o backup de origem.
5. **Ensaio de migração**: executar `alembic upgrade head` (021 → 022 → 023 → 024) com limites de lock/safety; conferir `alembic_version=024_commercial_schema`, 88 tabelas/constraints/índices e histórico/`NULL` preservados; executar `backend/scripts/check_commercial_024.py` e, quando aplicável, `backend/scripts/test_commercial_024.sh`; medir janela e locks sem alterar produção.
6. **Ciclo de reversão**: testar `alembic downgrade 023_banca_question_user` e re-`upgrade head` preservando dados longos; depois restaurar o dump `021` em banco descartável e confirmar `021_b5_contracts_parity` e paridade de dados. Registrar tempos e falhas.
7. **Encerramento**: revogar acessos, destruir clone/dump temporário e volumes descartáveis com registro, preservar somente relatório sanitizado e hashes. Qualquer divergência interrompe a publicação.

## 7. Roteiro do piloto comercial e janela de 72 horas (NÃO executado)

1. **Pré-condições**: revisão independente favorável do Codex, D1–D5 aprovadas/executadas, backup validado, par publicado por digest, saúde 7/7, contrato/documentos aprovados, janela e responsáveis definidos, canal de incidentes ativo.
2. **Piloto**: uma única venda autorizada, preferencialmente PIX, com plano/valor/hash contratual registrados; aceite do total cotado; conferir evento webhook autenticado único, assinatura/acesso/contrato, ausência de duplicidade e receita; não ativar manualmente acesso; registrar `settled`/data somente com prova de crédito; reconciliar tarifa/líquido mínimo. Não habilitar cartão sem decisão separada.
3. **Monitoramento 72 h**: checkpoints em 0–2 h, 24 h, 48 h e 72 h. Acompanhar: saúde/erros 5xx, disponibilidade do checkout, eventos aceitos/rejeitados/duplicados, contratos/assinaturas/entitlements, receita vs extrato, webhooks órfãos, suporte/incidentes, segurança/LGPD e backups. Guardar apenas logs/evidências sanitizadas. Sem expansão comercial durante a janela.
4. **Saída**: relatório final com métricas, conciliação, incidentes e decisão do proprietário; somente então considerar Item 43 encerrado.

## 8. Critérios objetivos de interrupção do piloto e acionamento de rollback

- **Interrupção imediata (pause vendas/expansão)**: cobrança duplicada ou pagamento confirmado sem ativação correspondente; acesso/assinatura concedidos sem pagamento autenticado; divergência de preço, bruto, tarifa ou líquido mínimo; receita registrada sem prova de crédito ou conciliada com diferença > R$ 0,01; duplicidade de assinatura/contrato/receita; falha repetida de verificação HMAC/segredo; evento sandbox aceito em PROD; corrupção/indisponibilidade do checkout por mais de 15 minutos; erro 5xx persistente; vazamento/exposição de dados ou credencial; divergência de hash contratual; qualquer alteração não autorizada em produção.
- **Ação**: acionar responsável, suspender flags de venda (mantendo recepção de webhooks), preservar logs/IDs/estado sem apagar dados, reconciliar eventos pendentes e decidir rollback. **Rollback de aplicação**: voltar ao par anterior por digest compatível com o esquema e validar saúde. **Rollback de banco**: somente com autorização expressa, usando backup validado em clone e procedimento de preservação/reconciliação; nunca executar dump destrutivo sobre dados vivos. Registrar decisão, horário, evidências sanitizadas e comunicação ao proprietário/Codex.

---

# Continuidade operacional pré-publicação — verificação de evidências (29/12/2026)

**SHA inicial:** `5f53ecb2889cd5284e371b49f1cf1e1374663d5a` (funcional `116c18b03990bde17802259ca906b1c672f800a7`; docs em `5f53ecb`).
**Branch:** `integration/moy-plg-pci-4079a3a`; worktree limpo; `origin` em `5f53ecb` e `main` em `4ca9b9d` (sem alteração). Nenhum push nesta rodada. Produção preservada (`moy-prod-backend`/`frontend:4f1d533`). Nenhuma cobrança real.

## Verificações realizadas (reaproveitando auditorias concluídas)

- **Evidências e hashes**: `SHA256SUMS` conferido com `sha256sum -c` em `ratification-20261229/` e `closure-20261229/` — 100% OK (5 e 6 arquivos).
- **Testes administrativos**: `test_etapa02_essential_management.py` 3/3 passed com API HTTP ativa e Postgres descartável 024; regressão 11 suítes 140/140 passed, 19 avisos, 0 falhas/skips.
- **Intelligence Engine**: `test_moy_intelligence_engine.py` 5/5 passed após `116c18b`; student 403 e token sem escopo admin preservados.
- **MFA/CSRF/RBAC**: diffs de `ef81269` e `116c18b` alteram somente testes; nenhuma flexibilização em código de produção. Novo teste prova admin sem `AdminRoleAssignment` = readonly e 403 em `/executive`, `/users` e mutação mesmo com MFA+CSRF.
- **Matriz Playwright 5 resoluções**: landing/login/register 20/20 ok (`MATRIX_5RES_FAILURES=0`); matriz financeira 10/10 combinações PIX+Cartão, 3 planos, modal trial expirado `403 ACCESS_EXPIRED`, checkout transparente e recuperação de acesso **com transporte simulado (`SIMULATED_PLAYWRIGHT_ROUTE`)**. Separar das evidências DEV autênticas (webhook de 13798/808/12990 e cartões DEV) — não equivalem a liquidação real.
- **Migração/backup/rollback**: ensaio descartável `021 -> 024` com `pg_dump -Fc` (366183 bytes), restauração 96/96 tabelas, upgrade até `024_commercial_schema`, downgrade `023`, reupgrade `024`, restauração do dump `021` (`TASK4_ALL_PASSED`).
- **Imagens/health**: par `116c18b` ativo em `:3061` com label OCI de revisão `116c18b…` nos dois componentes; health 7/7 `healthy`. **Correção documental:** digest real do backend `sha256:2a28c0423e6843ca8def637cff216505ed97a3bac75816923a3baf445ad79588` (coincide com `images-116c18b.txt`); frontend `sha256:c952a77f9e1fb6ed327e2b896e065aca3a9fe79704831cdb1b25217e93f871de`.
- **Código financeiro**: diffs `5ec41e7`, `e950413`, `56a1215`, `bc5d385` permanecem os validados (43 testes direcionados + suíte ampliada + PostgreSQL descartável). Sem nova falha comprovada; nenhum teste adicional foi executado nesta rodada.

## Sequência operacional de publicação (NÃO executada)

**A. Requisitos técnicos atendidos (staging):** par `116c18b` com 7/7 serviços saudáveis, suíte 140/140, IE 5/5, matriz visual 5 resoluções e matriz financeira simulada, MFA/CSRF/RBAC fail-closed, ensaio completo 021→024 com backup/restauração/rollback em descartável, correções financeiras versionadas e testadas, evidências com SHA256SUMS.

**B. Impedimentos técnicos reais:** nenhum bloqueio técnico conhecido em staging; porém a evidência não comprova ainda o clone obtido do dump produtivo real, a publicação por digest em produção, nem liquidação real. Revisão independente do Codex ainda não realizada.

**C. Decisões pendentes do proprietário:** privilégios/MFA das 3 contas admin em PROD; aprovação da transição do contrato vigente para `1.0-MOY` (hash `b82d4f10…`); chave pública de checkout da conta PROD correta em cofre; autorização de backup/transição/publicação/ativação e do piloto; janela de 72 h (item 43).

**D. Configurações necessárias em produção (somente após autorização):** `ABACATEPAY_CHECKOUT_PUBLIC_KEY` da conta correta, `MOY_CARD_SANDBOX=false`, `MOY_CARD_PRODUCTION_ENABLED` apenas com autorização explícita, flag contratual controlada, versão `1.0-MOY` publicada com hash conferido, segredo de webhook e vínculo da conta validados, imagens referenciadas por digest.

**E. Validações financeiras com liquidação real (piloto):** uma venda autorizada com aceite do total cotado; evento autenticado único + assinatura; conferir assinatura/acesso/contrato; acompanhar todas as parcelas no extrato por vínculo rastreável; comparar bruto, tarifa e líquido ao contrato e ao líquido mínimo; registrar `settled`/data apenas com prova de crédito; bloquear expansão e reconciliar divergências, estornos e disputas.

**F. Rollback:** suspender novas vendas; preservar webhooks; nunca restaurar dump sobre dados vivos; validar compatibilidade do par anterior por digest com o esquema vigente; restaurar par produtivo anterior por digest e reconciliar pagamentos/aceites pendentes; em staging, manter pares `babccf6`, `62d6468`, `27744d9` e volumes.

## Parecer preliminar e pontos para revisão independente do Codex

- **Parecer preliminar:** tecnicamente pronto em staging para revisão independente do Codex; **NO-GO comercial mantido** (40/43) até revisão independente e decisões/autorizações do proprietário (itens 40, 42, 43). Esta verificação não homologa a própria implementação.
- **Pontos para o Codex:** (1) conferir a correção documental do digest do backend contra `images-116c18b.txt` e labels OCI; (2) validar a correspondência temporal dos logs (executados antes dos commits `ef81269`/`116c18b`, sobre a árvore de trabalho então validada); (3) confirmar que a matriz financeira é transporte simulado e não substitui eventos DEV autênticos nem liquidação; (4) revisar os diffs financeiros e de testes/RBAC; (5) executar o ensaio 021→024 sobre dump real de produção em clone autorizado e a revisão independente de encerramento.

---

# MOY • Fechamento das Últimas Lacunas Técnicas (Pronto para Ratificação Codex) • 29/12/2026

**NO-GO comercial mantido exclusivamente por decisões/autorizações do proprietário (Itens 40, 42 e 43). Todas as lacunas técnicas de staging foram fechadas. 40 de 43 itens (93,0%).**
Branch `integration/moy-plg-pci-4079a3a`.
**SHA funcional consolidado**: `116c18b03990bde17802259ca906b1c672f800a7` (`116c18b`).
O commit deste arquivo é o checkpoint documental sincronizado via push fast-forward na branch dedicada (sem merge em `main`, sem alteração produtiva, sem cobrança real).

## Par único reconstruído e validado (`116c18b`) + Rollback preservado

- **Candidato ativo (`:3061`, `116c18b`)**:
  - `moy-backend-commercial-p0:116c18b` `sha256:2a28c0423e6843ca8def637cff216505ed97a3bac75816923a3baf445ad79588` (label OCI `org.opencontainers.image.revision=116c18b03990bde17802259ca906b1c672f800a7`; digest anteriormente registrado como `e5ca71…` era erro documental, corrigido em 29/12/2026)
  - `moy-frontend-commercial-p0:116c18b` `sha256:c952a77f9e1fb6ed327e2b896e065aca3a9fe79704831cdb1b25217e93f871de`
  - `/api/v1/health`: **7/7 serviços `healthy`** (`api`, `database`, `redis`, `qdrant`, `ollama`, `mcp`, `moy_mcp_pci`).
- **Pares de rollback preservados**: `babccf6`, `62d6468`, `27744d9`.

## Lacunas técnicas fechadas nesta rodada

1. **Matriz Financeira Playwright nas 5 resoluções oficiais (`1920×1080`, `1366×768`, `1024×768`, `768×1024`, `390×844`) — `FINANCIAL_MATRIX_5RES_FAILURES=0`**:
   - Executada em ambiente isolado com **transporte simulado (`SIMULATED_PLAYWRIGHT_ROUTE`)**, explicitamente distinto das evidências de webhooks DEV autênticos anteriores. Zero cobranças reais enviadas ao gateway; conta sintética removida ao final.
   - Validados: bloqueio `403 ACCESS_EXPIRED` + modal de trial expirado; os 3 planos (`TRIMESTRAL` PIX `123,40`, `SEMESTRAL` PIX `220,71`, `ANUAL` PIX `359,91`); cotações de cartão com parcelas/tarifas/totais (`3x 141,71`, `6x 269,92`, `12x 484,69`) e 4 inputs do checkout transparente `#moy-card`; contrato eletrônico `1.0-MOY`; 10/10 combinações PIX + Cartão nas 5 resoluções (foco, viewport, sem interceptação, sem overflow, CTA habilitado, 0 `pageErrors`); estado de pagamento pendente simulado e recuperação simulada de acesso (`SUBSCRIPTION_ACTIVE`, modal encerrado).
2. **Teste E2E Intelligence Engine (`backend/tests/test_moy_intelligence_engine.py`, commit `116c18b`)**:
   - Corrigida a preparação das operações administrativas (`/ufrn/import`, `/control-center/summary`, `/contests/bootstrap`) para usar sessão administrativa real (`POST /api/v1/auth/admin/login` + `AdminRoleAssignment(rbac_role="superadmin")` + TOTP MFA + CSRF em cliente isolado), preservando os testes negativos de bloqueio `403` para sessão de estudante e token sem escopo admin. **Resultado: 5 passed, 0 failed**.
3. **Ensaio completo `021 -> 024`, backup/restauração e rollback em banco descartável representativo (`TASK4_ALL_PASSED`)**:
   - Banco descartável `021_b5_contracts_parity` semeado -> `pg_dump -Fc` (`366181` bytes, SHA-256 `fde8a270c33015f9f3c08294d3df45d5467e217161611416bbb589723f7e83e3`) -> restauração verificada (`96/96` tabelas, `rev=021_b5_contracts_parity`) -> `alembic upgrade head` (`021 -> 022 -> 023 -> 024_commercial_schema`, histórico `generated_by_user_id=NULL`, `text` em `study_plan_items/study_plans/topics`) -> `alembic downgrade 023_banca_question_user` -> re-`upgrade 024_commercial_schema` -> rollback integral via restauração do dump `021` (`rev=021_b5_contracts_parity`, `users=1`). Bancos descartáveis removidos ao final.
4. **Evidências sanitizadas com `SHA256SUMS`**:
   - `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/closure-20261229/` (`financial-matrix-5res-simulated.log`, `test-intelligence-engine-e2e.log`, `images-116c18b.txt`, `candidate-116c18b-health.log`, `rehearsal-021-to-024.log`, `SHA256SUMS`).

## Pendências entregues ao Codex (exclusivamente decisões/autorizações do proprietário)

- **Item 40 (PENDENTE — decisão do proprietário)**: disponibilizar `ABACATEPAY_CHECKOUT_PUBLIC_KEY` da conta PROD correta em cofre, definir privilégios administrativos/MFA das 3 contas admin em PROD, aprovar a transição da versão contratual MOY vigente em PROD para `1.0-MOY` (hash `b82d4f10…`) e autorizar o ensaio/execução do backup + transição `021 -> 024` + publicação por digest em produção.
- **Item 42 (BLOQUEADO — autorização explícita)**: deploy produtivo, ativação comercial e venda piloto com liquidação real.
- **Item 43 (BLOQUEADO — pós-publicação)**: monitoramento 72 h após o Item 42.

---

# MOY • Investigação 403 Etapa 02 & Preparação para Ratificação Codex • 29/12/2026

**NO-GO comercial mantido. 40 de 43 itens (93,0%). Pronto para ratificação independente pelo Codex.**
Checkpoint remoto sincronizado: `e9c6c6904ad181712d28e5bf381fd51f355ac9b5`.
Commit de correção de teste (sem alterar MFA nem RBAC): `ef81269569fa30499571f6427e23b919e5ad8c83`. Sem push automático, sem alteração produtiva, sem cobrança real.

## Diagnóstico e resolução dos HTTP 403 em `test_etapa02_essential_management.py`

- **Causa raiz comprovada**: o endurecimento fail-closed em `backend/app/services/admin_rbac.py` (`resolve_admin_rbac_role`) atribui o perfil efetivo `readonly` (somente `executive:read`, `reports:read`, `maintenance:read`, `infra:read`) a qualquer conta `User(role=ADMIN)` sem linha explícita em `admin_role_assignments`. O teste legado criava `User(role=ADMIN)` sem `AdminRoleAssignment`, recebendo corretamente `403 Forbidden` em `/api/v1/admin/essential/executive` (`finance:read`) e `/api/v1/admin/essential/users` (`users:read`), mesmo após MFA + CSRF.
- **Correção aplicada (sem flexibilizar MFA ou RBAC)**:
  - Atualizado `_mk_user` em `backend/tests/test_etapa02_essential_management.py` para aceitar `rbac_role` explícito e persistir `AdminRoleAssignment` nos testes operacionais (`superadmin`), mantendo fluxo real de TOTP MFA + rotação CSRF e adicionando suporte a API HTTP ativa (`MOY_TEST_API_BASE_URL`).
  - Adicionado `test_etapa02_admin_without_rbac_assignment_is_readonly_and_blocked`, provando que admin sem `AdminRoleAssignment` continua bloqueado com `403` em `/executive`, `/users` e mutações mesmo após concluir MFA.
- **Observação adicional**: `test_moy_intelligence_engine.py::test_full_e2e_intelligence_engine_postgres` ainda gera token de estudante para `/intelligence/ufrn/import` (rejeitado com `403 Sessão de estudante não autorizada no Console Administrativo`), confirmando que o bloqueio de escopo admin permanece íntegro.

## Validação para ratificação Codex

- **API HTTP ativa + PostgreSQL 16 descartável na `024_commercial_schema`**:
  - `test_etapa02_essential_management.py`: **3 passed, 0 failed** contra API HTTP ativa (`moy-ratify-024-test-api`).
  - Regressão ampliada (11 suítes: `test_etapa02_essential_management`, `test_finance_risk_regressions`, `test_commercial_trial_golive`, `test_plan_entitlements`, `test_moy_commercial_pricing_contract`, `test_moy_native_quote`, `test_b1_security_homologation`, `test_moy_mcp_gateway`, `test_question_gateway`, `test_board_intelligence`, `test_trial_and_subscriptions`): **140 passed, 0 failed, 0 skipped**.
- **Playwright 5 resoluções** (`1920×1080`, `1366×768`, `1024×768`, `768×1024`, `390×844` em `/`, `/planos`, `/login`, `/register`, zero alterações de frontend desde `62d6468`, zero cobranças): **20/20 aprovadas (`MATRIX_5RES_FAILURES=0`)**.
- **Evidências sanitizadas**: `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/ratification-20261229/` (`alembic-024-upgrade.log`, `test-etapa02-active-api.log`, `backend-regression-11suites.log`, `playwright-5res-matrix.log`, `SHA256SUMS`).

## Pendências remanescentes (dependem de autorização do proprietário)

- **Item 40 (PENDENTE)**: execução autorizada do procedimento de backup produtivo restaurável, ensaio `021 -> 024` em clone do banco produtivo, reconciliação de chaves AbacatePay (`ABACATEPAY_CHECKOUT_PUBLIC_KEY`) e versão contratual `1.0-MOY` em produção, publicação por digest e venda piloto.
- **Itens 42 e 43 (BLOQUEADOS)**: deploy produtivo autorizado e janela real de 72 h.

---

# Correções financeiras OpenCode — 29/12/2026

**NO-GO comercial mantido. 40 de 43 itens. Quatro commits locais após `a5f8685`.** Produção intocada, sem push, sem merge em main, sem cobrança real.

## Commits locais (branch integration/moy-plg-pci-4079a3a)

- `5ec41e7` fix(moy): harden PIX checkout confirmation and stable contract binding
- `e950413` fix(moy): restrict cross-account PIX status and reconcile webhook reversals
- `56a1215` fix(moy): require settlement proof and reject duplicate PIX discounts
- `bc5d385` test(moy): cover PIX, webhook and manual revenue financial regressions

## O que foi corrigido

1. **Checkout PIX / contratos** — `external_id` estável `moy-contract-<contract_id>`, `confirm_before_bind`, consulta `/transparents/check` antes de vincular, timeout HTTP e ausência de `payment_id` retornam 504 `PAYMENT_CONFIRMATION_PENDING`, tentativa `initiated/ambiguous` bloqueia nova cobrança, replay devolve checkout já vinculado, eventos de tentativa registrados em `contract_events`, finalização idempotente com `FOR UPDATE OF c` e ignora estados terminais.
2. **Webhook / assinaturas** — consulta intercontas de status PIX só com sessão admin real + MFA + `finance:read`; validação de ambiente e aprovação em todos os eventos MOY aceitos; fallback de contrato por `metadata.contract_id`; bloqueio de reativação após estado terminal; reconciliação de receita com tarifa tardia sem duplicar assinatura/acesso; estorno antes/depois e disputa perdida revogam assinatura, entitlement, contrato, PIX e receita.
3. **Receita manual** — liquidação (`settled`) exige `settled_at` e prova (`settlement_proof` ou transação reconciliada); `gateway_tx_id` único (409); desconto PIX exige lastro em `pix_discount_usages`, validação do desconto canônico e bruto original.
4. **Testes** — `backend/tests/test_finance_risk_regressions.py` criado; mocks antigos de `test_commercial_trial_golive.py` atualizados.

## Validação executada (misscat, isolado, projeto descartável removido ao final)

- Suíte direcionada final: **43 passed** (`test_finance_risk_regressions.py`, `test_commercial_trial_golive.py`, `test_moy_commercial_pricing_contract.py`).
- Suíte ampliada: **134 passed** (`test_finance_risk_regressions`, `test_board_intelligence`, `test_plan_entitlements`, `test_commercial_access`, `test_b1_security_homologation`, `test_commercial_trial_golive`, `test_moy_commercial_pricing_contract`, `test_question_gateway`, `test_moy_mcp_gateway`, caso de `test_evidence_validation`) — executada antes do último refinamento de `admin_essential.py`; repetir antes de nova ratificação.
- Exercício com PostgreSQL real descartável (SQL nativo): reentrega com tarifa tardia, estorno pós/pós, disputa perdida, receita manual com prova/data, transação duplicada e desconto PIX sem lastro — `REAL_DB_OK`.
- `test_etapa02_essential_management.py` exige servidor HTTP ativo e permissões de admin no ambiente Compose; falhas 403 observadas em modo `run` não foram tratadas como regressão de código (não houve alteração em RBAC). Investigar em rodada com API ativa.

## Pendências mantidas (não fecharam com esta rodada)

- **Matriz financeira Playwright nas 5 resoluções** (1920×1080, 1366×768, 1024×768, 768×1024, 390×844): não executada; cenários suplementares seguem separados dos ratificados. Conferir mudanças desde `c87e75f` antes de reutilizar telas.
- **Item 40**: procedimento executável consolidado abaixo, porém **não ensaiado do início ao fim** nesta rodada. Backup restaurável, transição 021→024 em clone autorizado, publicação por digest, validação, reversão, venda piloto e conciliação continuam pendentes de execução autorizada.
- **Itens 42 e 43**: bloqueados (autorização do proprietário e 72 h reais). Sem janela iniciada.

## Procedimento executável do item 40 (rascunho operacional, NÃO executar sem autorização)

1. **Backup produtivo**: `pg_dump -Fc` do banco de produção 021 + dump do volume/arquivo de configuração; registrar SHA-256; restaurar em PostgreSQL 16 descartável e comparar catálogo/contagens; manter cópia off-host.
2. **Ensaio 021→024**: clonar o dump restaurado em instância descartável, executar `backend/scripts/test_commercial_024.sh` e `alembic upgrade head` observando locks (limites 2 s/60 s); conferir `alembic_version=024_commercial_schema`, 88 tabelas, constraints e índices; testar downgrade 024→023 e reupgrade preservando dados longos.
3. **Publicação por digest**: build por componente a partir do SHA aprovado, registrar `sha256` das imagens, referenciar por digest no compose produtivo (sem tag móvel). Validar `BUILD_GIT_SHA`, saúde dos 7 serviços, flag de contrato e versão `1.0-MOY` (hash `b82d4f10…`).
4. **Configuração produtiva (executar só após autorização)**: definir privilégios admin/MFA, publicar `1.0-MOY` com `seed_moy_contract_version(activate=True)` após conferir hash, disponibilizar `ABACATEPAY_CHECKOUT_PUBLIC_KEY` da conta correta em cofre, `MOY_CARD_SANDBOX=false`, `MOY_CARD_PRODUCTION_ENABLED` somente com autorização explícita, manter webhooks ativos e `PAYMENTS_ENABLED` conforme janela.
5. **Reversão**: suspender novas vendas, preservar recepção de webhooks, restaurar par anterior por digest validado contra o esquema vigente (não apontar imagens 021 para banco 024), reconciliar pagamentos pendentes e aceites; nunca restaurar dump sobre dados vivos.
6. **Venda piloto e conciliação**: uma venda autorizada com aceite do total cotado; conferir evento autenticado único, assinatura, direito de acesso, vínculo rastreável, extrato de todas as parcelas, bruto/tarifa/líquido vs contrato e líquido mínimo; registrar `settled`/data apenas com prova de crédito; bloquear expansão e investigar divergência.

## Rollback desta rodada

Reverter os quatro commits de código em ordem inversa se necessário (`git revert bc5d385 56a1215 e950413 5ec41e7`), mantendo a documentação. Nenhum efeito produtivo.

---

## Transferência operacional ao OpenCode — 29/12/2026, 16:22 UTC

**NO-GO comercial. Homologação integrada ratificada em staging. 40 de 43 itens concluídos.** Este checkpoint substitui estados operacionais conflitantes no histórico abaixo. O proprietário interrompeu a preparação do go-live para transferir a execução. A próxima revisão independente deve examinar o resultado do OpenCode.

### Referências e exclusividade

- Misscat, worktree /home/olyvyus/moy/staging/src-commercial-landing-p0, branch integration/moy-plg-pci-4079a3a.
- Par homologado babccf6f74da4e735f86fbf46de6eaa9e0114990. Base documental ec75eedc823799f5b040e3b0814e019c5a2ad088. Migração consolidada em ebe27c5. O commit desta transferência modifica somente este arquivo e o checklist. Obter seu SHA com `git log -1 --format=%H -- AGENT_HANDOFF.md`.
- GitHub observado com `git ls-remote` na branch dedicada ba8ea27a5373ac49b544181243d3e18dacc23e12 e main 4ca9b9d74a17c9e32eed1dcdfa8813d1852f4e93. Antes deste registro, sete commits exclusivos locais e zero exclusivos remotos. Sem push. Antes de sincronizar, confirmar ausência de divergência com `git fetch origin` e `git rev-list --left-right --count origin/integration/moy-plg-pci-4079a3a...HEAD`. Se a primeira contagem for positiva, parar para revisão. Push apenas autorizado, na branch dedicada, sem force.
- Git limpo antes deste registro. Sem código pendente no worktree. Fora do Git ficaram somente artefatos de preparação, scripts auxiliares, cache de navegador e evidências no diretório restrito abaixo. Não importar esse diretório no repositório. Na checagem de exclusividade não houve outra operação visível no checkout nem lock Git. As montagens remanescentes do nginx usam somente leitura. Reconfirmar antes de editar.

### Ambiente preservado e evidências

Diretório base /home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/.

- infra-access-20261229-authorized/ contém 52 artefatos conferidos por SHA256SUMS. Há 118 testes aprovados, 19 avisos, nenhuma falha ou omissão, sete serviços saudáveis na rodada ratificada e histórico pedagógico preservado. Reutilizar os resultados. Par, IDs e ressalvas na entrada seguinte.
- moy-commercial-authz-024 permaneceu ativo, sem portas publicadas. Backend e PostgreSQL saudáveis segundo Docker, web, guard, Redis e Qdrant em execução, migrate terminou com 0. Banco privado moy_commercial_test no volume moy-commercial-authz-024_db, revisão 024_commercial_schema da rodada ratificada. Pagamentos e checkout desligados. Apenas a API participa também da rede compartilhada. Não houve nova sonda integrada.
- go-live-20261229/ contém remote.log, prod.json, readiness.py, finance.yml, qa/mock.py, qa/quote.json, finance-start.log, api-start.log, firefox-install.log, pause.log e registros de estado. O primeiro arranque da API financeira falhou. Com python -m uvicorn a API ficou saudável. O Chromium recusou a sandbox do host. Firefox 162 via Playwright abriu e fechou com sucesso. Somente a raiz do guard temporário respondeu 200 nessa verificação HTTP. Nenhum cenário financeiro Playwright novo foi concluído.
- A pilha temporária moy-finance-qa-024 ficou **parada**. Volume próprio moy-finance-qa-024_db preservado. migrate saiu com 0, Qdrant com 143 ao receber a parada. A configuração é exclusiva de teste com transporte simulado, credenciais fictícias e rede privada. Não usar esses parâmetros fora do isolamento. Para retomar, preferir outro nome de projeto e volume descartável com segredos novos em memória, MOY_SHA=babccf6 e G absoluto apontando ao diretório go-live. Combinar compose.moy-candidate.yml e finance.yml. Confirmar rede exclusivamente interna antes de iniciar. O mock só atende cotações. Não enviar uma criação de cobrança ao gateway.
- Na pasta integration/ há public-c87e75f.log, modal-c87e75f.log, quote.json com 21 cotações e dev-final-1798458417/{final-idempotence,final-metrics-checked,unique.log,lifecycle2}. A confirmação DEV documentada foi de 13798 centavos brutos, 808 de tarifa e 12990 líquidos a receber. Cinco aprovações DEV antigas sem confirmação contratual continuam excluídas da receita. Não houve nova compra. Não extrapolar tarifa observada para outras parcelas nem confundir confirmação com liquidação.

### Pendências e prioridade

**Primeira tarefa técnica** — reproduzir com fixtures descartáveis e corrigir os riscos financeiros apontados na revisão independente do babccf6. São achados estáticos ainda sem correção ou regressão nesta rodada.

1. Em contracts.py, contracts_service.py e access_control.py, tratar timeout, confirmação antes do vínculo e reenvio sem cobrança duplicada. Vincular a tentativa PIX ao contrato de forma estável.
2. Em subscriptions.py, restringir consulta intercontas por sessão administrativa com MFA e finance:read. Validar ambiente e aprovação em todos os eventos aceitos. Exercer reentrega com tarifa inicialmente ausente, estorno anterior e posterior e disputa perdida, mantendo contrato, acesso e receita coerentes.
3. Em admin_essential.py, impedir liquidação manual sem prova e data e desconto PIX em duplicidade. Depois consolidar somente as lacunas da matriz em 1920×1080, 1366×768, 1024×768, 768×1024 e 390×844. Conferir o que mudou desde c87e75f antes de reutilizar as telas. Manter os cenários suplementares separados dos itens já ratificados.
4. Preparar e ensaiar backup restaurável, transição 021 → 024 em clone autorizado, publicação por digest, validação, reversão, venda piloto e conciliação. Faltam o procedimento executável final, sincronização autorizada e a revisão independente de encerramento.

### Item 40 e limites operacionais

Leitura de 29/12 em transação PostgreSQL somente leitura. Produção PostgreSQL 16 na 021_b5_contracts_parity, imagens de frontend e backend com tag 4f1d533. O runtime anterior tem pagamentos, checkout e flag contratual ativos, recorrência desligada. Configuração de API com marcador PROD, endpoint esperado e parâmetros de webhook presentes. Chave pública de checkout ausente. Flags específicas de cartão não declaradas no runtime consultado. Vínculo da conta e entrega produtiva não comprovados. Há uma versão MOY vigente diferente de 1.0-MOY. A 1.0-MOY está ausente, portanto não há hash produtivo dessa versão para validar. Não sobrescrever o contrato vigente nem ativar o seed às cegas. Três administradores ativos com superadmin, apenas um MFA confirmado.

Dependem do proprietário a definição dos privilégios administrativos e regularização do MFA, a aprovação da versão contratual e da transição, a disponibilização segura da chave da conta correta e as autorizações de sincronização, implantação, ativação e piloto. Os itens 42 e 43 permanecem bloqueados até publicação autorizada e 72 horas reais de observação. Nenhuma janela foi iniciada.

**Rollback do checkpoint** — nenhuma alteração produtiva a reverter. Manter o candidato homologado e a pilha financeira parada, sem remover volumes. Para desfazer somente este registro, usar git revert do commit documental após conferir o diff. Para regressão em staging, suspender o projeto afetado e usar o par anterior preservado por ID com o volume e configuração compatíveis. Não apontar imagens antigas automaticamente para a 024. Um rollback produtivo futuro exige backup restaurado em ensaio, imagens produtivas anteriores, suspensão de novas vendas, preservação dos webhooks e reconciliação das pendências antes de qualquer reversão de banco. Não executar downgrade ou restauração sobre dados vivos.

Sem alterações em produção, Olivio AI, Dona Gata ou serviços compartilhados. Proibidos cobrança real, nova compra DEV desnecessária, migração produtiva, ativação, publicação, merge em main, force-push e exposição de segredos ou dados pessoais. Não repetir auditorias aprovadas sem justificativa técnica.

## Homologação integrada de 29/12/2026 — candidato babccf6 aprovado em ambiente isolado

Esta entrada encerra os bloqueios técnicos registrados para b7ff8f5. Branch integration/moy-plg-pci-4079a3a, base ebe27c5, correção local babccf6f74da4e735f86fbf46de6eaa9e0114990. A revisão independente foi favorável após correção do resumo executivo e nova prova da sessão com MFA. As condições de aprovação foram cumpridas pela suíte final e pelas sondas. Sem liberação de produção.

| Componente | Imagem local | ID verificado no container |
| --- | --- | --- |
| Backend | moy-backend-commercial-p0:babccf6 | sha256:9ffb7188e07669bdcbbd1170c8f240dc073a4344a26ab481f664b04c7062ed78 |
| Frontend | moy-frontend-commercial-p0:babccf6 | sha256:298e5e948c14e6ad3298f098ef7284279c71d442f4bd7e46285aa4763339748f |

Um build por componente com git archive do SHA acima, sem push. A compilação do frontend inalterado usou cache. Conferidos BUILD_GIT_SHA e rótulo OCI nos dois serviços. Mantidos os pares 27744d9, 62d6468 e b7ff8f5 com os mesmos IDs. Projeto moy-commercial-authz-024 sem portas publicadas, banco e volume próprios, pagamentos e checkout desligados. A rede externa moy-ai-shared-net permaneceu declarada e ligada à API após recriação. PostgreSQL em 024_commercial_schema, Redis PING, Qdrant, Ollama com 3 modelos e LiteLLM responderam. MCP PCI saudável com 5 ferramentas e sem divergência. Question Gateway autenticado em uma consulta de contagem, sem entrega de questões. Interface, planos e API retornaram 200.

A suíte final passou nos 118 casos, com 19 avisos, zero falhas e zero testes ignorados. DNS corrigido no ambiente Compose com PostgreSQL privado. O filtro de questões foi exercitado com registros sintéticos revertidos, sem atestar acervo oficial. O 401 decorria da chamada anônima. A mesma rota de bancas exige autenticação e respondeu 200 com trial válido. Testados trial, Trimestral, Semestral, Anual, pausa, expiração, reativação, nove grupos de histórico e isolamento entre alunos.

Os geradores persistem com a conclusão da reserva. Falhas e expiração de 15 minutos impedem resultados parciais. Uma redação inválida não consome uso e apagar o texto preserva a unidade no ciclo de origem. A disputa pela última vaga do provedor foi serializada no PostgreSQL. A espera é limitada a três segundos com retorno 429. Chamadas de busca idênticas no mesmo processo compartilham o resultado ou erro e contam uma tentativa. Uma queda entre a requisição externa e o commit ainda exige conciliação com o provedor.

Rotas administrativas exigem sessão do titular, escopo, MFA e permissão. Conferidos 12 perfis em quatro domínios e os campos pessoais e financeiros do resumo. Sem atribuição válida, o perfil efetivo é readonly. Antes de futura publicação, conferir as atribuições explícitas de administração, inclusive superadmin e auditor. Nenhuma conta real foi modificada.

Evidências em /home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/antigravity-rescue-20261228/infra-access-20261229-authorized/. Ver commands.md, rounds.log, targeted.log, boundary.log, REVIEW.md, candidate.patch, results.log, cases.log, health.json, network.log, identities.log e SHA256SUMS. As duas regressões originais e a falha intermediária de SSOT na API anterior constam no histórico. Os 76 testes direcionados e a rodada final passaram após reiniciar a API. Continuam fora da homologação a liquidação financeira, a publicação e o monitoramento em produção.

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

## Operação de Finalização Técnica Integral — 30/12/2026 (retomada OpenCode)

- **Classificação:** FINALIZAÇÃO TÉCNICA PARCIAL — EXISTEM PENDÊNCIAS.
- **Status comercial:** LANÇAMENTO COMERCIAL NÃO AUTORIZADO — AGUARDANDO AUDITORIA INDEPENDENTE DO CODEX E AUTORIZAÇÃO EXPRESSA DO RESPONSÁVEL.
- **Checklist:** mantido em **40/43 (93,0%) — NO-GO comercial**; itens 40, 42 e 43 seguem pendentes/bloqueados.
- **Commit de código:** `0906849e134367237006aef0960ff370c95f5118` — publica canais oficiais confirmados pelo responsável (`suporte@moy.ia.br`, `privacidade@moy.ia.br`) em backend/frontend, sem alterar textos jurídicos, regras comerciais ou segurança.
- **Pacote documental:** `docs/finalizacao-tecnica/` (16 documentos obrigatórios: índice, estado inicial, rastreabilidade, inventários, relatórios de segurança/financeiro/LGPD/testes/infraestrutura/migração, alterações, pendências, checklist, handoff Codex e relatório executivo).
- **Evidências novas:** `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/finalizacao-tecnica-20261230/` (`README.md`, `SHA256SUMS`, logs sanitizados, patch). Evidências D2.4 `d24/` e `d24-audit-independent/` preservadas.
- **Validação:** frontend `tsc` RC=0 e Vitest 59/59; D21 backend 7/7; backend seletivo em PostgreSQL 16 descartável 164 passed / 10 failed em 5 arquivos (falhas registradas sem mascaramento); `alembic upgrade head` RC=0 em banco descartável.
- **Sem alteração:** `main`, produção, volumes/containers produtivos, documentos jurídicos (rascunhos preservados), regras comerciais, MFA/CSRF/RBAC, integrações reais; sem push/merge/deploy, sem cobrança/estorno real.
- **Pendências bloqueantes:** textos jurídicos finais/hashes ausentes; itens 40/42/43 de produção; ensaio protegido de migração em clone real não executado; falhas de testes backend; integrações IA/MCP/AbacatePay/e-mail não homologadas ponta a ponta.
- **Handoff:** `docs/finalizacao-tecnica/14_HANDOFF_PARA_CODEX.md`.

## Saneamento de pendências bloqueantes — 30/12/2026 (commit `62c69df`; 40/43 mantido)

- Stage A: suíte de referência 22 arquivos **170/170 passed** (10/10 falhas anteriores corrigidas sem enfraquecer MFA/CSRF/RBAC/legal); expansão honesta **178 passed** (26 arquivos). Divergência 174 vs 170 reconciliada no doc 16.
- Frontend: `tsc --noEmit` RC=0; Vitest **59/59**.
- Ensaio isolado PG16 descartável: `alembic upgrade head` RC=0, dump/restore RC=0, `025_cancellation_requests`, 97 tabelas (sem dados reais).
- Integrações controladas MCP+D21: 34 passed; nenhuma chamada real/cobrança/e-mail/PII.
- Textos jurídicos finais aprovados não localizados; somente rascunhos (hashes em `saneamento-pendencias-20261230/legal-search-manifest.txt`). Nada inventado/promovido.
- Itens 40 (PENDENTE), 42 e 43 (BLOQUEADOS) inalterados; checklist **40/43**. Evidências novas com `SHA256SUMS` em `evidence-commercial-plg-4079a3a/integration/saneamento-pendencias-20261230/`. Sem push/merge/produção.
- **LANÇAMENTO COMERCIAL NÃO AUTORIZADO — AGUARDANDO AUDITORIA INDEPENDENTE DO CODEX E AUTORIZAÇÃO EXPRESSA DO RESPONSÁVEL.**
