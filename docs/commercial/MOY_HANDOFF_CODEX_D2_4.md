# MOY — Handoff específico para revisão independente do Codex (D2.4)

Data: 30/12/2026. **NO-GO comercial mantido (40/43 — 93,0%).** Este documento prepara a auditoria independente; não declara homologação independente da própria implementação.

## 1. SHAs e estado Git

- **SHA inicial da retomada:** `583b121d863ad5f568cd04ec1ebda5ef47284308`
- **SHA funcional final:** `e3012a38470e1f08b3daba54a628ad74a05e5b90` (`e3012a3`)
- **Candidato jurídico anteriormente validado:** `9213a78067eedf38640e14b297496c5c232149b5` (`9213a78`)
- **SHA funcional informado anteriormente:** `e3012a3`
- **Commit de volume persistente:** `583b121d863ad5f568cd04ec1ebda5ef47284308` (somente `compose.moy-candidate.yml`)
- **Branch:** `integration/moy-plg-pci-4079a3a`; `main` e `origin` não alterados; sem push/merge.
- **Estado inicial:** worktree limpo, sem staged/unstaged/untracked rastreado, sem stash; alterações não versionadas auxiliares preservadas fora do Git (`compose.moy-candidate.yml`/`nginx.moy-candidate.conf` e `.d24-private/`).
- **Commit documental desta retomada:** obter com `git log -1 --format=%H -- AGENT_HANDOFF.md`. Nenhum commit de código adicional foi necessário nesta retomada.

## 2. Commits relevantes na linha D2.1 → D2.4

| Commit | Assunto | Papel na revisão |
|---|---|---|
| `4bf8b76` | docs(moy): add D2 legal document review and draft proposals | Revisão documental D2 (histórica) |
| `a007ec8` | feat(moy-d2.1): legal governance drafts, cancellation/manual-refund lifecycle (025), commercial rules SSOT, MOY identity consolidation | Base funcional D2.1 |
| `4fb6082` | docs(moy-d2.1): emergency handoff, PG16 DDL fix, hashes a007ec8 | Continuidade D2.1 |
| `ae29fb0` | fix(moy): bind legal consent and contract artifacts to approved document content | Vínculo jurídico/hash |
| `9213a78` | fix(moy): serialize contractual seed and validate identifiers before archival | Serialização/versionamento |
| `e3012a3` | test(moy): cover pinned legal documents and enforce explicit candidate settings | Candidato funcional final + fixtures das 4 regressões |
| `583b121` | fix(staging): retain private contract PDFs across candidate recreation | Volume persistente de contratos |
| commit documental local | docs(moy-d2.4): consolidate … | Checklist/matriz/handoff/evidências D2.4 |

## 3. Diffs relevantes para revisão independente

- `git diff 9213a78..e3012a3`: `backend/app/api/v1/endpoints/contracts.py` (`extra="forbid"`), `backend/app/core/csrf_protection.py` (fail-closed sem `ALLOWED_ORIGINS` explícito para MOY), `backend/app/services/privacy_service.py` (exige documentos verificados para MOY), `frontend/src/components/legal/consent-documents.tsx` (exibe identificador/SHA), `compose.moy-candidate.yml` (`BRAND_NAME: MOY`), testes B1/pricing ajustados.
- `git diff 9213a78..583b121`: acima + volume `contracts:/app/storage/contracts` e `volumes: contracts:` em `compose.moy-candidate.yml`.
- Correções de fixture em `e3012a3`: monkeypatch de `moy_consent_documents` com três anexos sintéticos aprovados (mantendo assert de checkout/preço) e `_FakeSeedDb.scalar()` com assert de `contract_templates ... FOR UPDATE`. Não há remoção de assertions, afrouxamento de MFA/CSRF/RBAC ou alteração de comportamento para mascarar falha.
- Correção de harness fora do Git: `d24/compose.yml` foi alinhado ao `583b121` (volume `contracts`) e às imagens `e3012a3` após detectar que o compose auxiliar gerado antes do commit não montava o volume. O PDF sintético foi restaurado do backup preservado (mesmo SHA-256) e a persistência revalidada.

## 4. Correções realizadas nesta retomada

- Nenhuma correção de código do produto foi necessária: as quatro regressões já estavam corrigidas em `e3012a3` por fixtures legítimas.
- Ajuste exclusivo no harness isolado de evidência (`d24/compose.yml`) para refletir o volume introduzido por `583b121` e executar `e3012a3`; PDF sintético preservado e volume validado por recriação exclusiva do backend.
- Consolidada a documentação D2.1/D2.3/D2.4, manifesto de evidências, `SHA256SUMS`, procedimentos reproduzíveis e rollback.

## 5. Testes reaproveitados vs. adicionais

**Reaproveitados (sem repetição):** fluxo jurídico Firefox ponta a ponta e correspondência de documentos/hashes; aceite contratual; PDF com três anexos; invalidação de aceite por mudança de versão; rejeição de hash adulterado/documento inexistente; bloqueio de ativação sem aprovação; MFA/CSRF/RBAC; cancelamento pelo assinante; consulta admin; isolamento entre assinantes; idempotência concorrente; reembolso manual simulado; frontend tsc/vitest (59)/next build; migração PG16 025; QA legal D2.4 em `9213a78` (setup/negative/rotate/browser).

**Adicionais (candidato `e3012a3`):**
- 4 regressões pendentes: **4 passed, 0 failed, 19 warnings** (`four-regressions-e3012a3.log`, `.rc=0`).
- 3 arquivos impactados incl. B1/D21/pricing com source frontend same-SHA read-only: **34 passed, 0 failed, 19 warnings** (`impacted-regressions-e3012a3.log`, `.rc=0`).
- Persistência: PDF sintético SHA `56cb8626fd91d535ffcdef4124a70333a886435ac88319d448457b528c6ec7ec`; antes/depois de recriar somente o backend com volume preservado, download autenticado 200, hash idêntico, três anexos íntegros, peer negado 403/404 (`persistence-before.log`, `persistence-after.log`).
- Ratificação jurídica funcional na stack final: 20 checks PASS, incluindo par antigo rejeitado, digest adulterado, versão inexistente, campo extra 422, MFA/CSRF/role/origem 403, versão ativa imutável, contrato histórico preservado (`legal-ratification-e3012a3.log`).
- Executável: imagens `e3012a3` com IDs/OCI/digests e `BUILD_GIT_SHA` conferidos; migrator exit 0; `alembic_version=025_cancellation_requests`; 115 tabelas; Redis PONG; Qdrant ready; guard `/`, `/planos`, `/register`, `/api/v1/health` 200; home MOY sem Olívio AI; volumes db/contracts preservados (`executable-ratification-e3012a3.log`).

## 6. Evidências verificáveis

Diretório: `/home/olyvyus/moy/staging/evidence-commercial-plg-4079a3a/integration/d23-executable-20261230/d24/`.
- Manifesto: `EVIDENCE_MANIFEST.md`; integridade: `sha256sum -c SHA256SUMS` (validar antes e depois de arquivar).
- Evidências anteriores preservadas: `../README.md`, `../SHA256SUMS`, `../../d21-continuity-20261229/` e `../../../antigravity-rescue-20261228/` (não alteradas).
- Credenciais/TOTP permanecem somente em `.d24-private/` fora das evidências; não há segredos nem dados reais no diretório `d24`.

## 7. Riscos remanescentes e limitações

- Saúde global `degraded` no ambiente isolado é deliberada: `ollama` aponta para host inexistente e `mcp` está desligado; `api`, `database`, `redis`, `qdrant`, `moy_mcp_pci` saudáveis. Não há geração de IA/MCP integrada testada neste isolamento.
- O incidente inicial de volume no harness auxiliar está documentado; o compose versionado em `583b121` estava correto e foi validado com `docker compose config` (RC=0). O PDF só existe no volume sintético porque foi restaurado do backup preservado após a primeira recriação do harness antigo.
- Persistência foi testada para recreação exclusiva do backend; recriação destrutiva de volumes não é operação de rotina e não foi executada.
- Nenhuma validação de liquidação real, produção, backup/clone produtivo, publicação por digest produtivo ou monitoramento de 72 h foi executada.
- Correções de fixtures em `e3012a3` devem ser revisadas quanto a representatividade (unidade de prévia legal isolada); QA D2.4 em `9213a78` cobre o fluxo completo com banco real sintético.

## 8. Decisões pendentes do proprietário

- **Item 40:** privilégios/MFA dos admins em PROD, aprovação jurídica/versão contratual e Termos/Privacidade comerciais, chave pública da conta AbacatePay correta em cofre, autorização de backup restaurável, ensaio `021→024` em clone protegido, publicação por digest, reversão e piloto/conciliação.
- **Item 42:** autorização explícita de deploy produtivo, ativação comercial e venda piloto com liquidação real.
- **Item 43:** monitoramento real de 72 h após publicação autorizada.
- **NO-GO comercial mantido** até essas autorizações e revisão independente favorável.

## 9. Pontos que exigem revisão independente do Codex

1. Auditar o diff `9213a78..e3012a3` e `583b121`, em especial `extra="forbid"`, CSRF fail-closed para MOY e exigência de documentos verificados.
2. Revisar as fixtures de `e3012a3` (prévia/seed) para confirmar que não mascaram defeito funcional nem enfraquecem assertions.
3. Conferir o harness `d24/compose.yml`/`compose-e3012a3.yml` contra `583b121`, a restauração do PDF sintético e os logs de persistência antes/depois.
4. Reexecutar `sha256sum -c SHA256SUMS` no diretório `d24` e conferir labels/digests das imagens `e3012a3`.
5. Validar a decisão de considerar Ollama/MCP indisponíveis como limitação deliberada do isolamento, não defeito de produto.
6. Confirmar que o NO-GO comercial (40/43) permanece e que nenhuma evidência foi apresentada como homologação independente.
