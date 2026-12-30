# 02 — Matriz de Rastreabilidade

| Requisito / decisão | Implementação / evidência | Verificação | Situação |
|---|---|---|---|
| Preservar repositório, branch e histórico | Base `a8805d0`; alterações locais; `main` e produção não tocadas | `git status`, `git log`, inspeção de containers | Atendido no escopo local |
| Publicar canais confirmados pelo responsável | Commit `0906849`: `commercial_rules.py`, `privacy.py`, `contact.ts`, páginas públicas, modal, rodapé, manutenção e suporte | Vitest 59/59 e `test_d21_legal_governance_cancellation.py` 7/7 | Implementado e validado tecnicamente; aprovação do responsável registrada |
| Não publicar documentos jurídicos sem texto/hash aprovados | Rascunhos e marcadores preservados; nenhuma ativação | Inspeção de `legal_documents.py`, `legal-documents-moy.ts`, `has_publication_approval` | Bloqueado por ausência de artefatos finais aprovados |
| Manter regras comerciais | Planos, trial 168h, limites e cancelamento/reembolso inalterados | `test_moy_commercial_pricing_contract.py` 18/18; `test_finance_risk_regressions.py` 16/16 | Preservado no escopo de teste |
| MFA/RBAC/CSRF administrativos | Implementação herdada `e3012a3`; MFA exigido para operações admin | `test_b1_security_homologation.py` 9/9; D2.4 | Implementado em código; configuração de produção pendente |
| Privacidade/LGPD técnica | Endpoints de visão geral, aceite, exportação, exclusão, cancelamento e admin; canais agora publicados | D21 7/7; Vitest 59/59 | Parcial: depende de textos jurídicos finais e validação de produção |
| AbacatePay | Fluxo de pagamento simulado e regras financeiras testadas | `test_finance_risk_regressions.py` 16/16; evidências D2.4 | Sem cobrança real; conta confirmada pelo responsável, chave pública de produção pendente |
| IA e integrações | Provedores/orquestrador e MCP presentes; isolamento desliga Ollama/MCP | Evidência D2.4 e testes seletivos | Não homologado ponta a ponta em produção |
| Migração protegida | Migrações sintéticas/D2.4 e `alembic upgrade head` em PG16 descartável | Log `alembic-upgrade.log` RC=0 | Ensaio em clone protegido real não executado |
| Testes backend | 22 arquivos executados isoladamente em PG16 descartável | 164 passed, 10 failed, 5 arquivos com falha | Parcial; falhas registradas sem mascaramento |
| Auditoria independente e autorização comercial | Fora do escopo desta execução | Pendente de Codex e responsável | Bloqueia o lançamento |
