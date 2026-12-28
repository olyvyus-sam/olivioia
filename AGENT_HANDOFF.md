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
