# 09 — Relatório de Infraestrutura

## Estado preservado

- Worktree de trabalho: `/home/olyvyus/moy/staging/src-commercial-landing-p0`, branch `integration/moy-plg-pci-4079a3a`.
- Base recebida: `a8805d0`; alterações locais commitadas em `0906849`; sem push/merge.
- Produção não foi alterada: containers `moy-prod-backend:006d384` e `moy-prod-frontend:32d7b86` permanecem como estavam.
- Stack isolada herdada `moy-d24-legal` executa `e3012a3`; não foi destruída nem promovida.
- Imagens de validação utilizadas: `moy-backend-commercial-p0:e3012a3` para testes backend; execução frontend local com Node/npm do worktree.
- Nenhum volume de produção foi montado nos testes desta rodada. O PostgreSQL descartável de testes foi criado em loopback e removido ao final.

## Saúde e isolamento

- Evidência D2.4: `api`, `database`, `redis`, `qdrant` e `moy_mcp_pci` saudáveis; saúde global `degraded` porque `ollama` aponta deliberadamente para host inválido e MCP está desligado no isolamento.
- A stack isolada não representa produção nem autoriza promoção. Não houve build/publicação de novas imagens nesta rodada; o código alterado foi validado por testes locais/montagem controlada.
- O teste de backend usou `--network host` para alcançar PostgreSQL descartável em `127.0.0.1:55432`; o container PG foi removido ao final. Nenhum segredo de banco foi persistido nas evidências.

## Pendências de infraestrutura/produção

1. Configuração e verificação de MFA/administradores em produção (item 40).
2. Chave pública/configuração AbacatePay no ambiente correto.
3. Backup restaurável e ensaio de migração em clone protegido de produção (item 42).
4. Publicação por digest com autorização expressa e monitoramento de 72 h (item 43).

**Conclusão:** infraestrutura isolada adequada para os testes executados; **implantação produtiva não realizada e não autorizada**.
