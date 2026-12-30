# MOY — Consolidação da Homologação D2.3/D2.4 (execução técnica)

Data: 30/12/2026 (UTC). **NO-GO comercial mantido; checklist 40/43 (93,0%).** Este registro consolida evidências técnicas e não substitui a revisão independente do Codex.

## Identificadores

- **SHA inicial da retomada:** `583b121d863ad5f568cd04ec1ebda5ef47284308` (worktree limpo; nenhum staged/unstaged/untracked rastreado).
- **SHA funcional final:** `e3012a38470e1f08b3daba54a628ad74a05e5b90` (`e3012a3`). O commit `583b121` altera somente o compose (volume persistente de contratos).
- **Candidato jurídico anterior reaproveitado:** `9213a78` (`9213a78067eedf38640e14b297496c5c232149b5`).
- **Branch:** `integration/moy-plg-pci-4079a3a`; sem push, sem merge em `main`, sem produção.
- **Commit documental desta rodada:** obter com `git log -1 --format=%H -- AGENT_HANDOFF.md`.

## Imagens efetivamente executadas no ambiente isolado final

| Componente | Imagem/tag | Image ID | OCI revision | RepoDigest |
|---|---|---|---|---|
| Backend | `moy-backend-commercial-p0:e3012a3` | `sha256:db2fd23293d2f55d9de78e96bf6ba34975a4b7e630b24d1f6ca1310c80675e68` | `e3012a38470e1f08b3daba54a628ad74a05e5b90` | `moy-backend-commercial-p0@sha256:db2fd23293d2f55d9de78e96bf6ba34975a4b7e630b24d1f6ca1310c80675e68` |
| Frontend | `moy-frontend-commercial-p0:e3012a3` | `sha256:dad14e792351fabb1c4540edf283644792c6e6d6ed123ea65003fe41f4e1fa12` | `e3012a38470e1f08b3daba54a628ad74a05e5b90` | `moy-frontend-commercial-p0@sha256:dad14e792351fabb1c4540edf283644792c6e6d6ed123ea65003fe41f4e1fa12` |

`BUILD_GIT_SHA` interno conferido nos dois containers = `e3012a38470e1f08b3daba54a628ad74a05e5b90`. Migrator e simulador também usam a imagem backend `e3012a3`.

## Build (seção A)

- Builds de `e3012a3` já concluídos pelo Codex antes da transferência: `backend-e3012a3-build.rc = 0` e `frontend-e3012a3-build.rc = 0`; imagens reaproveitadas sem rebuild desnecessário.
- Logs/imagens preservados em `d23-executable-20261230/d24/` (`backend-e3012a3-*`, `frontend-e3012a3-*`). Cache Docker preservado; demais pares/imagens não foram alterados.

## Quatro regressões pendentes (seção B)

- Falhas anteriores em `tests/test_moy_commercial_pricing_contract.py`: 3 casos paramétricos de prévia/contrato e 1 caso de seed inativo.
- Correções de fixture em `e3012a3`: declaração explícita de documentos aprovados sintéticos para a prévia e `_FakeSeedDb.scalar()` validando `contract_templates ... FOR UPDATE`. Não houve remoção de assertions, bypass de segurança ou alteração de código para mascarar falha; o código endureceu (`extra="forbid"`, CSRF fail-closed, `record_user_acceptance` exigindo documentos verificados em MOY).
- Resultado no candidato `e3012a3` (`.rc = 0`):
  - 4 regressões específicas: **4 passed, 0 failed, 19 warnings**.
  - 3 arquivos impactados (`test_b1_security_homologation.py`, `test_d21_legal_governance_cancellation.py`, `test_moy_commercial_pricing_contract.py`, com source frontend same-SHA read-only): **34 passed, 0 failed, 19 warnings**.
- Evidências: `four-regressions-e3012a3.log/.rc`, `impacted-regressions-e3012a3.log/.rc`.

## Persistência dos contratos eletrônicos (seção C)

- PDF sintético preservado: `.d24-private/pdf-backup/Contrato_MOY_MOY-2026-000001.pdf`, SHA-256 original **`56cb8626fd91d535ffcdef4124a70333a886435ac88319d448457b528c6ec7ec`** (idêntico a `d24/qa-contract.pdf`).
- Fluxo autenticado confirmado: contrato `0d5d7db9-6a0e-4115-9b39-e60b3e768610`, digest `caf2445739d06203a374e226951ba02b2f0cb834d6f411e47f98c7030fca1dda`, texto íntegro armazenado, três anexos históricos com hashes verificados (`terms_of_use`, `privacy_policy`, `cancellation_refund`), PDF `200` e `%PDF-`.
- Recriação **exclusivamente** do backend (`dc.sh up -d --no-deps --force-recreate backend`) com volume `moy-d24-legal_contracts` preservado; demais containers mantiveram IDs (ver `containers-before-recreate.txt` / `containers-after-recreate.txt`).
- Após recriação: download autenticado novamente `200`, PDF com SHA-256 idêntico ao original, artefato no volume íntegro, contrato e anexos persistidos. Outro assinante (`peer`) recebeu negação (`403/404`) em metadados e PDF.
- Nota de transparência: o `d24/compose.yml` auxiliar havia sido gerado antes de `583b121` sem o volume; a primeira recriação de teste expôs essa omissão do harness (não do compose versionado). O harness foi alinhado ao commit `583b121` (`volumes: [contracts:/app/storage/contracts]`), o PDF sintético foi restaurado do backup preservado com o mesmo hash e o ciclo completo foi revalidado com sucesso (`persistence-before.log`, `persistence-after.log`, `persistence-recreate.log`, `persistence-recreate.rc = 0`). Nenhum dado real foi usado.

## Ratificação jurídica funcional (seção D)

- Diff `9213a78..e3012a3` revisado: `AcceptAndCheckoutRequest` com `extra="forbid"`; `csrf_protection` fail-closed para MOY sem `ALLOWED_ORIGINS` explícito; `record_user_acceptance` recusa MOY sem documentos verificados; UI de consentimento exibe identificador e SHA-256; compose fixa `BRAND_NAME: MOY`; testes ajustados.
- `583b121` apenas adiciona volume persistente de contratos em `compose.moy-candidate.yml`.
- Verificações direcionadas na stack `e3012a3` (`legal-ratification-e3012a3.log`, `RC=0`): documentos exibidos/ativos com hash do conteúdo e identificador MOY; par antigo `QA-D24-A` rejeitado `409`; prévia contratual com digest igual ao SHA do texto e três anexos/hashes embutidos; digest adulterado `409`; versão inexistente `409`; campo extra `422`; publicação sem MFA/role/CSRF/origem válida `403`; versão ativa imutável `409`; contrato histórico preservado/legível com digest original.
- Validações jurídicas anteriores de `9213a78` reaproveitadas sem repetição integral (`browser-register.log`, `browser-checkout.log`, `negative-results.log`, `rotate-results.log`, `setup-results.log`), pois as alterações posteriores apenas endurecem validação/exibição.

## Ratificação executável (seção E)

- Stack isolada `moy-d24-legal` executando `e3012a3`: backend/frontend/simulador/migrate; health via guard `200`; `api`, `database`, `redis`, `qdrant`, `moy_mcp_pci` saudáveis; `ollama` deliberadamente apontada para host inexistente e `mcp` desabilitado no isolamento (status global `degraded` honesto, sem defeito de produto comprovado).
- PostgreSQL 16: `alembic_version = 025_cancellation_requests`; 115 tabelas públicas; 3 contratos sintéticos; migrator exit `0`.
- Redis `PONG`; Qdrant `all shards are ready`; frontend `/`, `/planos`, `/register` `200`; home MOY sem menções Olívio AI; integração frontend/backend via guard funcional; volumes `moy-d24-legal_db` e `moy-d24-legal_contracts` preservados.
- `compose.moy-candidate.yml` em `583b121` validado com `docker compose config` (RC=0), incluindo volume `contracts`. Evidência: `executable-ratification-e3012a3.log`.

## Testes reaproveitados e adicionais

- **Reaproveitados (sem repetição):** fluxo jurídico Firefox de ponta a ponta, correspondência de documentos/hashes, aceite contratual, PDF com três anexos, invalidação por versão, hash adulterado, documento inexistente, ativação sem aprovação, MFA/CSRF/RBAC, cancelamento, consulta administrativa, isolamento, idempotência concorrente, reembolso manual simulado, frontend 59 passed/tsc/build e migração PG16 025 de `d21-continuity`, além do QA D2.4 em `9213a78`.
- **Adicionais nesta retomada:** 4 regressões no `e3012a3`; 34 testes impactados; ciclo de persistência antes/depois de recriação do backend; 18+ checks de ratificação jurídica na stack final; validação executável completa da stack `e3012a3`.

## Procedimentos reproduzíveis

1. Conferir estado: `git -C /home/olyvyus/moy/staging/src-commercial-landing-p0 rev-parse HEAD` (esperado `583b121` antes do commit documental) e `git status --short`.
2. Build (somente se imagem ausente): `bash d24/build.sh e3012a3` (preserva cache; valida OCI revision).
3. Regressões: `docker run --rm --network none -e SECRET_KEY=local-test-secret-not-production -e BRAND_NAME=MOY -e ALLOWED_ORIGINS='["http://guard"]' moy-backend-commercial-p0:e3012a3 python -m pytest -q tests/test_moy_commercial_pricing_contract.py::test_contract_preview_uses_same_database_price_and_renders_clause tests/test_moy_commercial_pricing_contract.py::test_moy_version_seeds_with_schema_status_and_inactive_default`.
4. Subir/validar stack: `bash d24/dc.sh up -d`; `bash d24/runtime_validate.sh`; `python3 d24/legal_ratification.py`; `python3 d24/persistence_check.py after`.
5. Confirmar integridade das evidências: `cd d24 && sha256sum -c SHA256SUMS`.

## Rollback

- **Documentação:** `git revert <commit documental>` (nenhum efeito produtivo).
- **Aplicação isolada:** as imagens `9213a78` (e anteriores) permanecem preservadas; se necessário, voltar tags do compose isolado para `9213a78`/`ae29fb0` mantendo schema 025 e os volumes `moy-d24-legal_db`/`moy-d24-legal_contracts` — nunca remover volumes. O compose candidato `583b121` mantém o volume `contracts`; não publicar nem migrar produção.
- **Produção:** intocada; qualquer rollback futuro segue o procedimento documentado em `AGENT_HANDOFF.md` (suspender vendas, preservar webhooks, par anterior por digest compatível, sem restauração destrutiva sobre dados vivos).
