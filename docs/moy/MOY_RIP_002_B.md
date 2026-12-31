# MOY-RIP-002-B — auditoria e correções em 31/12/2026

**NO-GO** para integração definitiva. Auditoria da entrega do OpenCode e testes
do Codex são distintos. As correções novas aguardam revisão independente.

## Cadeia de custódia

misscat, /home/olyvyus/moy/handoff/moy-rip-002-a. Foram conferidos 17 arquivos
mais o próprio manifesto, dois hashes internos remapeados por nome e gzip do tar.
Os backups em backup/ cobrem o Acer até daa55e5. O bundle RECONCILIADO separado
é o que contém 3b0d7bd. git bundle verify em repositório vazio encontrou três
históricos completos. Clone isolado limpo, git fsck --full, seis documentos
idênticos e 353 entradas de git log coincidentes. git cherry HEAD daa55e5
confirmou equivalência de 9fbb2b2, c108c74, daa55e5. Apenas 060a61d não tem
equivalente. A base oficial 4ca9b9d é ancestral direto da série reconciliada.
Inspeção de caminhos, diff --check, padrões de segredos e acionadores de CI
antes do push dedicado de 3b0d7bd, confirmado por ls-remote. Nenhum merge.

## Diferenças críticas

4ca9b9d e 3b0d7bd não têm o filtro generated_by_user_id do snapshot. A correção
da indexação de três colunas existe, mas o relato sobre propriedade era inexato.
O diff de 19 arquivos não excluiu testes. A base oficial omite 022–025, seis
arquivos de teste backend do snapshot e d21-legal-commercial.test.ts (4 casos de
rascunho, canais, oferta anual e rotas). Em 3b0d7bd alembic heads falha com
KeyError 025_cancellation_requests. Não reparentear 026 para 021.

O comparativo git merge-tree com staging 1802dae apontou conflito em um comentário
de _priority. No worktree qa foi aplicado só o delta RIP sobre 1802dae, mantendo
a indexação e isolamento. Não há diff em /gestao sobre cada base. Não publicar o
histórico comercial em conjunto sem revisar a divergência com 5f53ecb no GitHub.

## Diagnóstico da suíte

Mesmo Docker sem rede, CPU 1, memória 1300m, dependências da imagem comercial
1802dae e código de cada revisão montado somente leitura. Comando diagnóstico
no diretório backend de cada revisão

    python -m pytest tests -q --tb=line --disable-warnings -o asyncio_mode=auto -p no:cacheprovider --ignore=tests/test_mcp_and_agents.py --ignore=tests/test_ssot_phase01_integration.py

Dois módulos apresentaram erros de coleta adicionais na corrida integral com
--continue-on-collection-errors. Foram separados para reproduzir o recorte de 144
falhas e 32 erros. Todos os quatro diagnósticos retornaram 1.

| Código | Passaram | Falhas | Erros | Ignorados |
|---|---:|---:|---:|---:|
| 060a61d | 213 | 135 | 36 | 0 |
| daa55e5 | 224 | 144 | 32 | 0 |
| 4ca9b9d | 149 | 98 | 4 | 2 |
| 3b0d7bd | 160 | 107 | 0 | 2 |

Em daa55e5, 32 erros de fixture comercial por MOY_TEST_DATABASE_URL ausente.
Das 144 falhas, 124 sem event loop, 4 arquivos ausentes no mount, 4 DNS, 1
conexão, 2 configuração comercial, 1 proteção do catálogo fora de test, 3
fixtures sem test_stages, 1 cadastro 422, 1 prompt e 1 inspeção de integração.
170 dos 176 identificadores já falhavam antes. Em ambas as comparações os seis
adicionais são cinco testes assíncronos RIP (passam isolados) e a asserção de
ligação direta ao engine, agora via RIP. Comparação por identificador não
comprova causa idêntica. A suíte geral continua vermelha.

## Resultado técnico e limites

- ce4f8cf, afb0d25, e3142e8 na linha de correções. Filtro de propriedade no
  acervo, contagem, gravação e leitura. Cache por snapshot e tópico, retirada do
  fallback global após matrícula ausente, rejeição de origem desconhecida.
  Bloqueio de licença inválida, rascunho e envio com lock e segunda entrega 409.
  Repetição preserva escopo. Acervo parcial solicita só o déficit limitado a 60
  e deduplica. Purga por provedor retira conteúdo sem apagar tentativas por CASCADE.
- Testes direcionados com pytest -o asyncio_mode=auto em test_moy_rip_001.py,
  test_question_gateway.py e test_etapa5a1_homologation.py::test_simulated_exams_wires_universal_question_engine.
  32 passaram em SQLite (24 avisos). O teste herdado substitui enforce_active_access
  e ajusta metadata SQLite. Não é evidência de autorização real.
- Em qa/moy-rip-002-b 6a0e565, repetir bash scripts/qa/rip002_postgres.sh.
  PostgreSQL 16 sem rede externa, trial sintético real sem bypass, 32 passaram
  (18 avisos). Mesmo conjunto, não somar. A primeira integração encontrou três
  erros de fixture db_session ausente, corrigidos no worktree PG. Testes incluem
  autoria, rascunho, entrega, revisão, nova tentativa, recusa entre alunos,
  expiração, preservação de tentativa e preenchimento parcial controlado.
- 025 do código anterior → 026 → 025 → 026 confirmado apenas em banco vazio.
  mode NOT NULL default standard. Downgrade apaga mode. Não é prova de rollback
  com histórico adaptativo. TypeScript --noEmit sem diagnósticos e Vitest
  --no-cache --maxWorkers=1 --minWorkers=1 em qa, 59/59 em 10 arquivos,
  incluindo cinco testes D2.1. Não houve homologação visual ou financeira.
- RIP presente em simulados, flashcards e resumos. QG-01 com cache, cotas,
  deduplicação e fallback verificados em contratos locais. Sem chamadas externas,
  custos, prova de licenciamento real, concorrência em carga ou validação universal.

## Retomada

Evidências no misscat em /home/olyvyus/moy/staging/rip002b-verificacao-WOljYHoH.
Validar SHA256SUMS.B, conferir o bundle incremental qa.bundle com pré-requisito
1802dae. Revisar independentemente o delta 1802dae..6a0e565 e a base comercial
antes de promover qualquer candidato. Validar dados históricos e rollback seguro,
resolver coleta e ciclo assíncrono em CI, testar licenças e concorrência. C–H
não liberadas. Nunca aplicar 026 avulsa sobre a branch reconciliada.
