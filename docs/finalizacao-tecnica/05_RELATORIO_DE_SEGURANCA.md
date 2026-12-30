# 05 — Relatório de Segurança

## Controles verificados

- **MFA/TOTP administrativo:** login administrativo cria sessão não verificada; `enforce_admin_mfa_verified` bloqueia operações protegidas sem MFA. Testes B1: **9 passed, 0 failed**.
- **RBAC:** papéis administrativos e permissões aplicados em rotas sensíveis; auditoria D2.4 confirmou `readonly` e escritor.
- **CSRF e origem:** validação fail-closed para MOY sem `ALLOWED_ORIGINS`; payloads com campos extras retornam 422; origem não permitida retorna 403. Cobertura nos testes B1 e jurídicos.
- **Documentos e contratos:** ativação exige aprovação por SHA exato; hash divergente, versão inexistente e tentativa sem MFA/role/CSRF/origem foram rejeitados no D2.4. Rascunhos com marcadores não podem ser publicados.
- **Segredos e dados:** nenhum segredo de produção, PII real ou credencial real foi usado/copiado nesta rodada. Logs de evidência foram sanitizados; credenciais de banco descartável não foram persistidas.
- **Isolamento:** execução de testes backend em PostgreSQL 16 descartável local; nenhum volume ou container de produção foi montado/alterado.

## Achados e ressalvas

1. A configuração de MFA/administradores em **produção** não foi validada nesta rodada (bloqueio do item 40).
2. Os documentos jurídicos continuam em rascunho; não houve publicação nem ativação contratual real, preservando o bloqueio de segurança jurídica.
3. A suíte seletiva backend apresentou falhas em testes legados de cadastro/admin/agentes; nenhuma falha foi escondida ou teve asserção removida. É necessário saneamento antes de declarar regressão zero.
4. A stack isolada mantém Ollama/MCP desabilitados; isso é limitação de isolamento, não certificação de segurança de integrações externas.
5. O relatório não substitui auditoria independente do Codex nem teste de penetração.

**Conclusão de segurança:** controles técnicos centrais permanecem aprovados no escopo testado; **GO de segurança para produção não é declarado**.
