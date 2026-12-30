# 10 — Ensaio Protegido de Migração

## O que foi efetivamente executado

- **Não foi executado** nenhum ensaio sobre clone protegido de produção nem manipulação de dump real.
- Foi executado `alembic upgrade head` em PostgreSQL 16 descartável (`olivio_ci`) como parte do ambiente de testes seletivos: **RC=0** (`logs/alembic-upgrade.log`).
- Evidências anteriores D2.4 registraram ensaios sintéticos e migração isolada até `025_cancellation_requests`, com 115 tabelas e validação de persistência/volume em stack descartável.
- O procedimento protegido aprovado pelo responsável foi lido, mas não há ambiente/credenciais verificados nesta execução para copiar dados pessoais de produção com segurança.

## Procedimento recomendado antes de produção

1. Obter autorização específica e janela protegida; usar clone restaurado de backup em host isolado, sem exposição pública.
2. Sanitizar/limitar dados pessoais conforme necessidade; registrar hash do dump e cadeia de custódia sem armazenar PII em evidências.
3. Executar backup prévio, `alembic current`, `alembic upgrade head` até a cabeça única e validar contagem/integridade das tabelas e amostras sintéticas/sanitizadas.
4. Validar aplicação contra o clone, rollback documentado e restauração do backup; registrar logs e SHA-256.
5. Submeter resultados à auditoria independente antes de qualquer migração produtiva.

## Bloqueio

A ausência de clone protegido verificado e de autorização de execução caracteriza **pendência bloqueante** do item 42. Nenhuma afirmação de ensaio produtivo é feita neste documento.
