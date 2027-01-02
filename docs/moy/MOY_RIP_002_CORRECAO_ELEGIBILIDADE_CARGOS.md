# MOY-RIP-002 — Correção da elegibilidade de cargos compostos

**Branch:** `fix/moy-rip-002-composite-position-eligibility`  
**Worktree:** `/home/olyvyus/moy/staging/rip002fix-composite`  
**Base auditada:** `0b3144f6fa84cfea67059182bff3102e4d27ab59`  
**Commit de implementação:** `f0d5084cb78f4c96b2c4916b7d90256e8bf5c205`

> Escopo: correção técnica da falha de comprovação de identidade de cargo composto apontada pela auditoria independente RIP-002. Este documento **não declara aprovação visual do fluxo de 30 questões**, **não declara GO comercial** e não autoriza merge, deploy, alteração de produção, instalação do MinerU ou remoção do NVIDIA Parse.

## 1. Causa raiz

Em `CatalogPipelineService.review_document_origin`, a promoção de `ExamPosition` de `LEGACY_UNVERIFIED` para `VALIDATED` exigia, literalmente:

```python
cls.normalize_text(item.title) in cls.normalize_text(item.source_excerpt)
```

O parser estruturado do edital TCU/AUFC 2025 extrai o cargo composto como título único unido por travessão:

- `AUDITOR FEDERAL DE CONTROLE EXTERNO — CONTROLE EXTERNO — AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO`
- especialidade: `CONTROLE EXTERNO — AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO`
- página: `1`

Já a página oficial do PDF usa a redação:

- `2 DO CARGO DE AUDITOR FEDERAL DE CONTROLE EXTERNO – ÁREA DE CONTROLE EXTERNO /`
- `ORIENTAÇÃO: AUDITORIA DE TECNOLOGIA DA INFORMAÇÃO`

A identidade é semanticamente completa e está na mesma unidade documental/página, mas o título não é substring literal contígua do trecho. Por isso o cargo permanecia `LEGACY_UNVERIFIED`, nenhum tópico era vinculado ao cargo e o endpoint oficial de simulado retornava `HTTP 422 — Nenhum tópico validado para o escopo solicitado`.

## 2. Correção genérica e mapeamento de serviços

Não foi adicionada regra específica de banca, concurso, ano ou TCU. A correção implementa correspondência determinística por componentes estruturados:

- `ExamNoticeParserService.position_components(title, specialty)` decompõe cargo, área, subárea, especialidade, ênfase, orientação, formação/habilitação em componentes ordenados, removendo apenas rótulos explícitos (`ÁREA`, `ESPECIALIDADE`, `ORIENTAÇÃO`, etc.) e conectores.
- `ExamNoticeParserService.position_evidence_matches(...)` normaliza tipografia (acentos, caixa, travessões, barras, dois-pontos, quebras de linha, espaços), exige cada componente na ordem dentro de um único trecho limitado, aceita apenas rótulos/conectores explícitos entre componentes, valida limites de início/fim contra contexto de outro cargo e rejeita:
  - área/orientação/especialidade divergente;
  - identidade parcial ou prefixo vizinho;
  - componentes dispersos entre cargos/unidades;
  - ocorrência ambígua/duplicada no mesmo trecho;
  - trecho que não está na página indicada;
  - variação ortográfica aproximada (não há fuzzy matching).
- `CatalogPipelineService.review_document_origin` substitui a checagem literal por `position_evidence_matches(...)`, preservando todas as barreiras anteriores e posteriores: edital principal/complementar compartilhado, HTTPS público, hash oficial dos bytes, pertinência órgão/edital/ano, página indexada, trecho do parser, proveniência, vínculo oficial e SSOT.

Serviços mapeados e exercitados no fluxo oficial:

| Serviço | Papel |
|---|---|
| `ExamNoticeParserService.parse_notice_text` | Extrai cargo composto, especialidade, página e excerto oficial. |
| `ExamNoticeParserService.position_components` / `position_evidence_matches` | Prova genérica de identidade estruturada no mesmo trecho/página. |
| `CatalogPipelineService.review_document_origin` | Revisão oficial e promoção condicionada de cargo; mantém hash/origem/página/proveniência. |
| `CatalogPipelineService.link_verified_document_syllabus` / `_reanalyze_document_syllabus` | Vinculação de disciplinas/tópicos apenas a cargos elegíveis e reconsolidação SSOT. |
| `ssot_engine.validate_and_consolidate_ssot` | Snapshot oficial com evidência por página/documento/hash. |
| `POST /api/v1/simulated-exams` | Gate oficial que retorna `422` sem tópicos validados e `201` com pool autorizado. |

## 3. Evidência antes/depois (PDF oficial TCU/AUFC)

Fonte: `backend/tests/fixtures/reference_pdfs/tcu-aufc-edital-2025.pdf`  
SHA-256: `96a62df769b4be7f5d74c393526dd0ebd6f9a0c8872df6c328af6d3c71fb6e9b`  
Páginas: `53`

| Verificação | Antes (`0b3144f`) | Depois (`f0d5084`) |
|---|---|---|
| Título literal no excerto | `false` | — |
| Correspondência estruturada por componentes | — | `true` |
| Área divergente (`Controle Interno`) | aceitação indevida evitada | `false` |
| Orientação divergente (`Auditoria de Sistemas`) | aceitação indevida evitada | `false` |
| Página divergente | rejeitada | `false` |
| Cargo após revisão oficial | `LEGACY_UNVERIFIED` | `VALIDATED` |
| Evidência do cargo | ausente | página `1`, SHA oficial, excerto e método determinístico registrados em `validated_position_evidence` |

Evidência reproduzível: `pre_post_evidence.json` no diretório privado de evidências.

## 4. Arquivos modificados

| Arquivo | Mudança |
|---|---|
| `backend/app/services/exam_notice_parser.py` | Matcher genérico de componentes estruturados, normalização tipográfica alinhada à fonte e validação de limites/ambiguidade. |
| `backend/app/services/catalog_pipeline.py` | Uso do matcher na revisão oficial, preservando origem, hash, página, excerto e SSOT. |
| `backend/tests/test_notice_parser.py` | Matriz unitária positiva/negativa de cargos compostos, tipografias, rótulos, vizinhos, ambiguidade, página e quase-correspondência. |
| `backend/tests/test_ssot_phase01_integration.py` | Teste de integração com PDF oficial TCU, contraprova HTTP 422/201, 30 questões autorizadas, idempotência, snapshot e não vazamento para cargo vizinho. |

Nenhuma alteração foi feita em frontend, produção, Docker global, credenciais, MinerU, NVIDIA Parse, Nemotron, pagamentos ou retenção.

## 5. Matriz de testes

### 5.1 Unitários (`test_notice_parser.py`, 18 casos no total)

Positivos:
- cargo composto TCU com travessão, barra, dois-pontos, acentos e quebra de linha;
- variante sem acentos, hífen e linha única;
- área/subárea/ênfase com rótulos;
- cargo simples com requisitos;
- ênfase e habilitação/formação;
- linha de tabela;
- variação de preposição (`Professor de Língua Portuguesa`).

Negativos:
- área diferente com mesmo cargo;
- orientação diferente com mesma área;
- prefixo de cargo vizinho na mesma linha;
- componente obrigatório ausente;
- componentes dispersos entre unidades de cargos distintos;
- identidade completa duplicada no mesmo trecho (ambiguidade);
- excerto ausente na página indicada;
- quase-correspondência semântica/ortográfica.

### 5.2 Integração oficial (`test_ssot_phase01_integration.py`)

`test_composite_position_review_promotes_legacy_ssot_and_allows_30_question_exam`:
1. carrega o PDF oficial TCU com hash e 53 páginas conferidos;
2. cria cargo `LEGACY_UNVERIFIED` e documento oficial compartilhado com páginas indexadas;
3. comprova `HTTP 422` antes da revisão;
4. executa `review_document_origin` com o fluxo oficial;
5. verifica cargo `VALIDATED`, evidência na página `1`, documento/hash/método e tópicos vinculados (146 tópicos validados; páginas entre 1 e 53, incluindo página 43);
6. repete a revisão e comprova idempotência sem duplicar tópicos;
7. consolida SSOT oficial: 142 tópicos validados entram no snapshot oficial (subconjunto estrito dos 146, todos com página/proveniência; os 4 restantes não são promovidos manualmente nem usados na contraprova);
8. cria 30 questões sintéticas autorizadas no snapshot e comita no banco descartável;
9. `POST /api/v1/simulated-exams` retorna `201` com exatamente 30 questões;
10. submissão com gabarito conhecido retorna `30/30`, `total_score=100.0`.

`test_composite_position_review_does_not_validate_or_link_neighboring_position`:
- adiciona cargo vizinho de mesmo cargo-base e área diferente;
- após a revisão, o vizinho permanece `LEGACY_UNVERIFIED`, sem vínculos `PositionDiscipline`, sem tópicos próprios e ainda retorna `HTTP 422`.

## 6. Verificação de segurança e integridade

- Sem hardcode de TCU/banca: diff de `backend/app/services` não contém literais `TCU`, `AUDITOR`, `FEDERAL`, `CONTROLE` ou `TECNOLOGIA`.
- Sem fuzzy/LLM/heurística indiscriminada: comparação exata de tokens normalizados, ordenados e delimitados.
- Sem correspondência entre páginas: excerto precisa existir na página declarada e os componentes precisam ocorrer no mesmo trecho limitado.
- Sem promoção manual: `LEGACY_UNVERIFIED → VALIDATED` somente pelo fluxo oficial com origem/hash/página/excerto.
- Sem bypass de SSOT: snapshot, vínculos e gate de simulado continuam passando pelos serviços oficiais.
- Fixtures e testes usam banco PostgreSQL descartável isolado; produção não foi acessada.
- `tests/test_isolation.py`, `compileall`, `alembic upgrade head` e paridade ORM/migrações executados com sucesso.

## 7. Resultado SSOT, HTTP 422 e regressão

### SSOT e contraprova HTTP

- Antes da revisão: `POST /api/v1/simulated-exams` → `HTTP 422`.
- Depois da revisão oficial com 30 questões autorizadas: `HTTP 201`, 30 questões, contexto `current`.
- Submissão: `30` corretas, `0` incorretas, `100.0`.
- A aprovação do fluxo visual completo de 30 questões permanece reservada ao Codex/homologação designada; nenhum script declarou aprovação visual.

### Regressão executada em PostgreSQL 16 descartável

| Suíte | Resultado |
|---|---|
| Backend principal (CI, sem os 6 arquivos de plataforma/comercial) | `387 passed` |
| Integração SSOT (`test_ssot_phase01_integration.py`) | `58 passed` |
| Plataforma/comercial em banco/API descartáveis | `55 passed` |
| Alvo RIP-002 (unitário + integração composta/vizinha) | `20 passed` |
| Total backend | `500 passed` |
| Frontend | `tsc --noEmit`, `npm run lint`, `59 Vitest`, `next build` OK |
| Estática/isolamento/migração/paridade | `compileall`, `test_isolation.py`, `alembic upgrade head`, `ripc_parity.py` OK |

## 8. Restrições preservadas

- Produção, imagens `moy-prod-*` e serviços existentes não foram alterados.
- Sem merge, deploy, despesas ou chamadas externas pagas.
- Sem instalação/download/uso do MinerU; preparação permanece suspensa e preservada em `/home/olyvyus/moy/staging/mineru-pre-homologacao-prep-20270102/`.
- NVIDIA Parse não foi removido; decisão de descomissionamento permanece suspensa pelo gate RIP-002.
- Nenhuma alteração em Nemotron, pagamentos ou retenção.
- Nenhum arquivo de branch Codex/Antigravity foi modificado.
- Docker prune global não foi executado; apenas containers descartáveis `rip002fix-*` foram usados.

## 9. Manifesto privado de evidências

Diretório: `/home/olyvyus/moy/staging/rip002fix-composite-evidence/`

| Arquivo | SHA-256 |
|---|---|
| `candidate.patch` | `293bd7009669696af7808c119fe1b4c0c9ea81a26c70bfda352514e1d0502faa` |
| `commercial_platform_suite.log` | `ca532ea94705723d15b4f9b37294da17f414df677153a68927ddc6dbb680ea14` |
| `frontend_checks.log` | `da3722f8e12675b9cb56ea574fa863450416b324a03ee9e235354301e8af0d63` |
| `pre_post_evidence.json` | `64e2a3836ca2bffdde69787dfa42b1233f4f52a9c7b118eec833497b855c43fb` |
| `regression_and_targeted.log` | `c71e7e8837fbd0abba765c948a4ed23f1bbfdb5f38c9b65f2df80a9f60636219` |
| `tcu_fixture_sha256.txt` | `dd7863ee85dc9796c53a8093d8a89f089e1efe1d1cc5ca7a62cd60524c9a4aa6` |
| `SHA256SUMS` | manifesto dos arquivos acima |

Evidências prévias preservadas:
- auditoria Codex: `/home/olyvyus/moy/staging/audit-final-0b3144f/resume/` e relatório em `/home/olyvyus/moy/staging/audit-final-0b3144f/src/docs/moy/MOY_RIP_002_AUDITORIA_FINAL_CODEX.md`;
- RIP-002 anterior: `/home/olyvyus/moy/staging/rip002gh-opencode-evidence/`;
- preparação MinerU suspensa: `/home/olyvyus/moy/staging/mineru-pre-homologacao-prep-20270102/` e `/home/olyvyus/moy/staging/mineru-microetapa0-20270102/MICROETAPA0_INVENTARIO.md`.

## 10. Commits e push

- Base auditada: `0b3144f6fa84cfea67059182bff3102e4d27ab59`
- Implementação: `f0d5084cb78f4c96b2c4916b7d90256e8bf5c205`
- Relatório: commit imediatamente posterior no mesmo branch.
- Push autorizado somente para `origin/fix/moy-rip-002-composite-position-eligibility`.

## 11. Instruções exatas de retomada pelo Codex

1. Acessar o host e o worktree:
   ```bash
   ssh olyvyus@100.79.16.96
   cd /home/olyvyus/moy/staging/rip002fix-composite
   git fetch origin fix/moy-rip-002-composite-position-eligibility
   git checkout fix/moy-rip-002-composite-position-eligibility
   git log --oneline 0b3144f6fa84cfea67059182bff3102e4d27ab59..HEAD
   ```
2. Conferir diff e ausência de alterações proibidas:
   ```bash
   git diff --stat 0b3144f6fa84cfea67059182bff3102e4d27ab59..HEAD
   git diff 0b3144f6fa84cfea67059182bff3102e4d27ab59..HEAD -- backend/app/services
   ```
3. Reexecutar a contraprova oficial com PostgreSQL descartável e o PDF de hash `96a62df769b4be7f5d74c393526dd0ebd6f9a0c8872df6c328af6d3c71fb6e9b`:
   ```bash
   docker run -d --name rip002fix-db --network none --memory 2g --cpus 2 \
     -e POSTGRES_USER=olivio_ci -e POSTGRES_PASSWORD=synthetic_test_pw -e POSTGRES_DB=olivio_ci \
     postgres:16-alpine
   # aguardar pg_isready; então executar os testes no container QA com:
   # ENVIRONMENT=test DATABASE_URL=postgresql+asyncpg://olivio_ci:synthetic_test_pw@127.0.0.1:5432/olivio_ci
   # SSOT_TEST_DATABASE_URL=<mesma URL>, alembic upgrade head e:
   python -m pytest -p no:cacheprovider -q --tb=short -o asyncio_mode=auto \
     tests/test_notice_parser.py \
     tests/test_ssot_phase01_integration.py::test_composite_position_review_promotes_legacy_ssot_and_allows_30_question_exam \
     tests/test_ssot_phase01_integration.py::test_composite_position_review_does_not_validate_or_link_neighboring_position
   ```
4. Validar os logs e hashes em `/home/olyvyus/moy/staging/rip002fix-composite-evidence/SHA256SUMS`; os resultados esperados são `20 passed` no alvo, `387 passed` na suíte principal, `58 passed` na integração SSOT, `55 passed` na plataforma/comercial e frontend com `59` testes Vitest + build.
5. Aprovar ou rejeitar a jornada visual completa de 30 questões (atividade humana/Codex designado). Somente após essa homologação retomar a preparação suspensa de Document Intelligence/MinerU; não executar instalação, download, API externa, remoção do NVIDIA Parse, merge ou deploy sem nova autorização explícita.
