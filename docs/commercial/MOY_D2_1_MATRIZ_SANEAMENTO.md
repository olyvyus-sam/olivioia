# MOY — Matriz de Saneamento D2.1 (consolidada em D2.4)

Atualizada em 30/12/2026. **NO-GO comercial mantido (40/43 — 93,0%)**; nenhuma alteração em produção, cobrança real, dado real, push ou merge em `main`.

## Escopo e rastreabilidade

- Worktree: `/home/olyvyus/moy/staging/src-commercial-landing-p0`
- Branch: `integration/moy-plg-pci-4079a3a`
- Base funcional D2.1: `a007ec8` (`feat(moy-d2.1): legal governance drafts, cancellation/manual-refund lifecycle (025), commercial rules SSOT, and MOY identity consolidation`)
- Continuidade documental: `4fb6082` (handoff emergencial, correção DDL PG16 e hashes de `a007ec8`)
- Endurecimento jurídico/contratual: `ae29fb0` → `9213a78` → `e3012a3`
- Implantação do volume persistente de contratos: `583b121`
- **SHA funcional final ratificado nesta rodada:** `e3012a38470e1f08b3daba54a628ad74a05e5b90` (`e3012a3`); `583b121` altera somente `compose.moy-candidate.yml` (volume `contracts`).

## Matriz de achados e saneamento

| ID | Achado / risco | Correção aplicada | Commit | Verificação nesta rodada | Evidência | Situação |
|---|---|---|---|---|---|---|
| D2.1-01 | `ensure_privacy_schema()` executava `ALTER TABLE user_legal_acceptances` antes do `CREATE TABLE` em PostgreSQL 16 limpo | Ordem do DDL corrigida e coluna criada como `VARCHAR(32)` | `a007ec8` / `4fb6082` | Migração 025 e suite legal em PG16 descartável | `d21-continuity-20261229/pg16-migration-025.log`, `d23-executable-20261230/d21-final.log` | Encerrado |
| D2.1-02 | Remanescentes públicos `olivio.com.br` / “Moy IA” em SEO e páginas | Consolidação da identidade MOY; históricos preservados | `a007ec8` | Home via guard sem menções Olívio AI; testes frontend | `executable-ratification-e3012a3.log`, `d21-continuity-20261229/frontend-validation.log` | Encerrado |
| D2.1-03 | Rascunhos jurídicos podiam ser publicados com marcadores pendentes/versão divergente | Bloqueio `409 UNRESOLVED_DRAFT_MARKERS`, `409 LEGAL_APPROVAL_REQUIRED`, imutabilidade e versionamento | `a007ec8`, `ae29fb0`, `9213a78` | Suite D21 e QA legal D2.4 (40+ checks) | `d24/setup-results.log`, `d24/negative-results.log`, `d24/rotate-results.log`, `d24/legal-ratification-e3012a3.log` | Encerrado tecnicamente; publicação real depende do proprietário/jurídico |
| D2.1-04 | Ciclo de cancelamento/arrependimento CDC e reembolso manual sem registro idempotente | Migração `025_cancellation_requests`, serviço idempotente, reembolso manual com prova | `a007ec8` | Migração 025 aplicada; testes D21 (7 passed) | `impacted-regressions-e3012a3.log`, `executable-ratification-e3012a3.log` | Encerrado |
| D2.1-05 | Aceite jurídico não estava vinculado ao conteúdo aprovado exibido | `check_presented_documents` e vínculo de hash/ID/versão no registro/aceite | `ae29fb0`, `9213a78` | Rejeição de par antigo/adulterado/inexistente e aceite fresco | `d24/negative-results.log`, `d24/rotate-results.log`, `legal-ratification-e3012a3.log` | Encerrado |
| D2.1-06 | Seed contratual sob concorrência podia duplicar versão/template | Serialização com `SELECT ... FOR UPDATE` em `contract_templates` | `9213a78` | Regressão de seed + suite de precificação/contrato | `four-regressions-e3012a3.log`, `impacted-regressions-e3012a3.log` | Encerrado |
| D2.1-07 | Regressões de fixtures após vínculo de documentos aprovados (4 falhas) | Fixtures atualizadas para declarar documentos aprovados sintéticos e `scalar()` com lock; sem flexibilizar código/segurança | `e3012a3` | 4/4 regressões passam no candidato final; 34/34 nos 3 arquivos impactados | `four-regressions-e3012a3.log`, `impacted-regressions-e3012a3.log` | Encerrado |
| D2.1-08 | Candidato podia iniciar sem `BRAND_NAME=MOY`/origens explícitas e aceitar campos extras no checkout | `BRAND_NAME: MOY` no compose, CSRF fail-closed sem `ALLOWED_ORIGINS` explícito, `extra="forbid"` no checkout, exibição de identificador/SHA nos documentos | `e3012a3` | Teste B1/CSRF, `422` para campo extra, build e stack `e3012a3` | `impacted-regressions-e3012a3.log`, `legal-ratification-e3012a3.log`, `executable-ratification-e3012a3.log` | Encerrado |
| D2.1-09 | PDFs de contratos ficavam apenas no filesystem do container e se perdiam na recriação | Volume nomeado `contracts:/app/storage/contracts` no compose | `583b121` | PDF sintético preservado, hash idêntico antes/depois de recriar somente o backend e volume preservado | `d24/persistence-before.log`, `d24/persistence-after.log`, `d24/containers-before-recreate.txt`, `d24/containers-after-recreate.txt` | Encerrado |
| D2.1-10 | Compose auxiliar `d24/compose.yml` gerado antes de `583b121` não montava o volume e perdeu o PDF efêmero na primeira recriação de teste | Harness isolado alinhado ao commit `583b121` (volume `contracts` e imagens `e3012a3`); PDF sintético restaurado do backup preservado (SHA-256 original) e persistência revalidada | harness (fora do Git) | PDF original `56cb8626…` restaurado no volume, baixado autenticado, backend recriado isoladamente, baixado novamente com hash idêntico | `d24/compose-e3012a3.yml`, `d24/persistence-before.log`, `d24/persistence-after.log` | Encerrado; sem alteração de código do produto |
| D2.1-11 | Ratificação jurídica após `9213a78` | Revisão do diff `9213a78..e3012a3` e checks direcionados na stack final | `e3012a3`, `583b121` | Correspondência documento/hash, versionamento, histórico, invalidação de aceite antigo, MFA/CSRF/RBAC e isolamento entre assinantes | `d24/legal-ratification-e3012a3.log`, `d24/persistence-after.log`, `impacted-regressions-e3012a3.log` | Encerrado tecnicamente; sem auto-homologação independente |

## Riscos e pendências mantidos

- **NO-GO comercial**: itens 40 (pendente), 42 e 43 (bloqueados) permanecem sob decisão/autorização expressa do proprietário.
- Publicação real de documentos comerciais, MFA dos administradores de produção, chaves do gateway, backup/clone produtivo, migração produtiva, piloto e monitoramento de 72 h seguem não executados.
- Ollama/MCP permanecem deliberadamente indisponíveis/desligados no ambiente isolado D2.4; saúde reporta `degraded` de forma honesta, sem impacto nos contratos/legal/cancelamento.
- A revisão independente do Codex é obrigatória; este documento não declara homologação independente.
