# 01 — Estado Inicial

## Base recebida

- Repositório oficial: `/home/olyvyus/moy/staging/src-commercial-landing-p0` (remoto `misscat`).
- Branch: `integration/moy-plg-pci-4079a3a`.
- HEAD inicial: `a8805d04c9cec102922dfa69cbd8f1c494f5adcb` — ratificação documental da auditoria independente D2.4.
- Worktree inicial limpo, sem stash; histórico preservado.
- `main` não foi alterada. Produção permaneceu intocada (`moy-prod-backend:006d384`, `moy-prod-frontend:32d7b86`).
- Stack isolada `moy-d24-legal` executava a candidata funcional `e3012a3`.

## Estado funcional e comercial herdado

- D2.4 encerrada tecnicamente com evidências hasheadas (73 arquivos em `d24/`, incluindo `SHA256SUMS`; 4 em `d24-audit-independent/`). A auditoria independente ratificou o escopo testado, sem homologar produção.
- Checklist comercial em **40/43 (93,0%)**, com **NO-GO comercial** mantido.
- Itens remanescentes: **40 (pendente), 42 e 43 (bloqueados)**, dependentes de configuração/MFA de produção, aprovação e publicação jurídica, chave pública AbacatePay, ensaio protegido de migração/restauração, publicação por digest, piloto e monitoramento de 72 h.
- Documentos jurídicos no repositório permaneciam como rascunhos (`1.1-MOY-DRAFT`, `1.0-MOY-DRAFT`) com marcadores não resolvidos, `noindex`/draft e sem hashes finais aprovados. A aprovação do responsável não forneceu os artefatos finais versionáveis.
- Canais de atendimento ainda estavam marcados como `pending_homologation`/não publicados, apesar de o responsável ter confirmado os endereços oficiais.

## Achados técnicos da inspeção

1. Canais oficiais confirmados pelo responsável (`suporte@moy.ia.br` e `privacidade@moy.ia.br`) ainda não eram publicados no backend, frontend, rodapé, modal de contato, página de contato, página de privacidade, tela de manutenção e acionador de suporte.
2. O formulário de contato permanecia bloqueado em modo `api` sem endpoint, exibindo mensagem de homologação; não havia envio automático nem armazenamento de mensagens.
3. O ambiente de testes backend não é autoexecutável: parte dos testes exige API/PostgreSQL descartável e o `conftest` legado usa SQLite em memória; a suíte completa inicial falhou antes de produzir resultado conclusivo.
4. Documentos jurídicos e configuração de produção continuam sem artefatos aprovados/seguros para publicação.
