# 16 — Saneamento de Pendências Bloqueantes — 30/12/2026

**NO-GO comercial mantido. Checklist 40/43 (93,0%); itens 40 (PENDENTE), 42 e 43 (BLOQUEADO).**
Nenhuma alteração em produção, cobrança, e-mail real, dado real/PII, push ou merge em `main`.
Commit funcional desta rodada: `62c69df` (branch `integration/moy-plg-pci-4079a3a`).
Evidências imutáveis da rodada anterior preservadas; nova rodada em
`evidence-commercial-plg-4079a3a/integration/saneamento-pendencias-20261230/` com `SHA256SUMS`.

## A) Falhas de testes backend — corrigidas sem enfraquecer segurança

Suíte de referência de 22 arquivos: **170/170 passed** (log `logs/backend-reference-22files.log`).
As 10 falhas anteriores em 5 arquivos passaram a 0. Causas e correções:

- `conftest.py`: transporte ASGI funcional (substituiu fixture quebrada), descarte de engine por teste (evita erro de event loop asyncpg), fixture sintética de documentos jurídicos ativos apenas para teste (monkeypatch `MOY_LEGAL_APPROVALS`, sem representar aprovação real), fixture de questões sintéticas.
- `test_auth.py` / `test_phase5_evolution.py`: cadastro com CPF/aceite/`presented_documents` reais e app ASGI em vez de URL fixa `127.0.0.1:8000`; fluxo Bearer limpo após cookies.
- `test_admin_console.py`: RBAC `superadmin`, 403 `ADMIN_MFA_REQUIRED` antes do MFA, enrollment TOTP real via `/auth/admin/mfa/setup` e `/confirm`.
- `test_mcp_and_agents.py`: marcador `@pytest.mark.asyncio` ausente.
- `summary_generator.py`: prompt `REVISAO_ULTIMA_HORA` voltou a incluir `Mnemônicos` e `Prazos`.
- `mcp_server/tools/syllabus_tool.py` e `law_tool.py`: campos de compatibilidade restaurados (`status`, `syllabus`, `exam_title`, `matched_count`; fallback de artigos com `id`) preservando catálogo/consulta.
- `agent_orchestrator.py`: invoca de fato `get_law_articles` e `search_exam_syllabus`.

Nenhum teste removido, pulado, com asserção enfraquecida ou resultado esperado alterado.

### Reconciliação 174 vs 170
O relatório anterior citava 174 testes, mas a soma real do TSV por arquivo da suíte de 22 arquivos era **170** (160 passed + 10 failed). O alvo 174 não correspondia a casos coletados. Para superar honestamente o alvo sem inflar:
4 arquivos adicionais (`test_trial_and_subscriptions`, `test_health`, `test_rag`, `test_adaptive_engine`) somaram **8 passed** => **178 passed** em 26 arquivos (`logs/backend-expanded.log`).

## B) Itens 40, 42 e 43 (texto original da matriz)

| Item | Texto original | Dependência / ação requerida | Resultado |
|---|---|---|---|
| 40 | Configuração/MFA de administradores em produção não executada nem validada | Requer autorização e janela produtiva: revisar RBAC/MFA das contas, reconciliar schema prod (021 vs código 025), contrato/chave pública e conciliação | **PENDENTE** |
| 42 | Depende de aprovação/publicação jurídica, configuração AbacatePay em produção, backup restaurável e ensaio protegido | Textos finais aprovados ausentes; chave pública AbacatePay ausente no runtime prod; clone prod não autorizado; publicação exige autorização expressa | **BLOQUEADO** |
| 43 | Depende de publicação produtiva por digest, piloto autorizado e monitoramento de 72 h | Depende do item 42 e de autorização expressa de deploy/piloto; monitoramento de 72 h reais não iniciado | **BLOQUEADO** |

Inspeção não destrutiva nesta rodada: contentores `moy-prod-backend`/`moy-prod-frontend` em execução (imagens `sha256:c6349b13…` / `sha256:cd4b9cd7…`), nenhuma mutação. Nenhum TOTP/seed/credencial solicitado.

## C) Documentos jurídicos finais
Busca em repo, histórico/branches/worktrees, docs, evidências e diretórios autorizados não localizou textos finais aprovados pelo proprietário. Permanecem apenas rascunhos `1.1-MOY-DRAFT` / `1.0-MOY-DRAFT` e institucional `1.0-MOY` não publicada (`legal-search-manifest.txt` com SHA256). Nenhum texto inventado nem rascunho promovido a aprovado. Solicitação ao proprietário: nomes/caminhos ou formato original, versão, data de vigência e registro de aprovação de Termos de Uso, Política de Privacidade e Política de Cancelamento e Reembolso (regras de cancelamento/reembolso e pré-existentes já aprovadas permanecem registradas).

## D) MFA
Validado em testes reais de código: bloqueio administrativo sem MFA, enrollment/confirmação TOTP, dependências RBAC/MFA em endpoints e ciclo de cancelamento/reembolso. Suítes: `test_b1_security_homologation.py` (9), `test_admin_console.py`, `test_d21_legal_governance_cancellation.py` (7), todas verdes (170/170 e 34/34 na rodada de integração). Produção não foi reconfigurada; item 40 permanece pendente.

## E) Integrações (controladas, sem efeitos reais)
- Testes locais/isolados verdes: MCP gateway + D21 (`34 passed`), Nvidia/Lightning (25), question gateway (8), resiliência de summary (4), entre outros na suíte 170.
- Nenhuma chamada externa paga, e-mail real, cobrança, webhook real ou mensagem a usuário foi executada.
- AbacatePay: chave pública ausente no runtime prod (evidência anterior); sem cobrança/refund/reconciliação real autorizados.
- Groq/Grok, e-mail transacional (SPF/DKIM/DMARC), MOY-QG-01: validação de integração real permanece não autorizada/limitada a testes controlados; distinguir provedores e não consumir cota real.

## F) Clone protegido
Não houve acesso a backup de produção nem autorização para clonar dados reais. Executado apenas ensaio sintético descartável, sem PII, rede produtiva ou credenciais produtivas. Clone protegido real **não executado**.

## G) Ensaio de migração/restauração (isolado)
PostgreSQL 16 descartável (`postgres:16-alpine`), sem dados reais: `alembic upgrade head` limpo RC=0 (até `025_cancellation_requests`), `pg_dump` lógico (293.724 bytes), restauração em banco novo RC=0, `alembic current` = `025_cancellation_requests`, 97 tabelas restauradas (`logs/isolated-migration-restore.log`). Isto valida o procedimento em descartável, não substitui ensaio do backup real de produção.

## H) Regressão
- Frontend: `tsc --noEmit` RC=0; Vitest **10 arquivos / 59 testes passed** (`logs/frontend.log`).
- Backend referência: **170/170 passed**; expansão: **178 passed** em 26 arquivos.
- Diagnóstico de coleta completa: 444 testes; execução integral 394 passed, 13 failed, 5 skipped, 32 errors (`logs/backend-full.log`). Erros/falhas concentram-se em `test_commercial_access.py` e testes legados que exigem `MOY_TEST_API_BASE_URL`/`MOY_TEST_DATABASE_URL` com host/banco isolados de teste e serviços externos — fora da suíte de referência; não foram enfraquecidos nem ocultados.

## I/J) Tabela comparativa final

| Dimensão | Baseline anterior | Rodada atual |
|---|---|---|
| Frontend | 59/59 | **59/59** (tsc RC=0) |
| Backend suíte referência | 164/174 reportado (real 160/170, 10 falhas) | **170/170 passed** |
| Falhas backend referência | 10 | **0** |
| Expansão cobertura | — | **178 passed** (26 arquivos) |
| Checklist comercial | 40/43 | **40/43** (40 pendente; 42/43 bloqueados) |
| Documentos jurídicos finais | ausentes/rascunhos | **ausentes; rascunhos preservados, sem promoção** |
| MFA | sem validação completa | **testes técnicos verdes; prod pendente (item 40)** |
| Integrações reais | não homologadas | **apenas controladas/locais; reais não autorizadas** |
| Clone protegido | não executado | **não executado (sem autorização/backup)** |
| Migração isolada | tarefa anterior em descartável | **repetida/verde em PG16 descartável (até 025)** |
| Restauração isolada | tarefa anterior em descartável | **verde em descartável (97 tabelas, head 025)** |

## Intervenções humanas necessárias
1. Autorização expressa para inspeção/mudança produtiva do item 40 e ensaio com backup real/clone protegido.
2. Fornecimento dos textos jurídicos finais aprovados (arquivos/versao/vigencia/registro de aprovação) e autorização de publicação.
3. Configuração AbacatePay produtiva em cofre e autorização de piloto/deploy por digest + monitoramento 72 h (itens 42/43).
4. Revisão independente do Codex.

## Veredito
**LANÇAMENTO COMERCIAL NÃO AUTORIZADO — AGUARDANDO AUDITORIA INDEPENDENTE DO CODEX E AUTORIZAÇÃO EXPRESSA DO RESPONSÁVEL.**
