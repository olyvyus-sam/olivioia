# MOY_CONSOLIDACAO_DEFINITIVA_RC.md

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br` / `https://moy.ia.br/gestao`)
**Branch de Consolidação:** `integration/moy-consolidated-release-candidate`
**Data:** 2026-12-25
**Natureza:** Relatório Consolidado Cumulativo e Não Regressivo das 4 Frentes (5-A.1 + IE-01-A + QG-01 + Control Center 01-A, preservando Etapa 02 em andamento em `src-control-center`).

---

## 1. Matriz de Compatibilidade e Preservação das 4 Frentes

| Frente | Branch / Origem | SHA de Referência | Estado na Consolidação | Classificação |
|---|---|---|---|---|
| **Frente 1 — Plataforma Educacional (5-A.1)** | `origin/release/moy-etapa5-rc-2026-12-24` | `66f49b28f5441c8da679e606ef52c14c01c3c9bf` | Base da branch consolidada (`universal_question_engine.py`, `document_provenance.py`, `015b`, `015c`) | **Implementado e homologado** |
| **Frente 2 — MOY Intelligence Engine (IE-01-A)** | `origin/feat/moy-intelligence-engine-hack-de-banca` | `30c46bedc32f9423fc4c1c77aeae60f11192de7c` | Merge limpo (0 conflitos), UFRN 30+2 questões + CPNU 2 + `016_moy_intelligence_engine.py` | **Implementado e homologado** |
| **Frente 3 — MOY Question Gateway (QG-01)** | `origin/feat/moy-question-gateway-api-das-questoes` | `14e24e34717aada34aa3d929f908a4e31b330da1` | Integrado via `MoyQuestionGatewayPortAdapter` ao `UniversalQuestionEngine`; 8 tabelas + 16 rotas + 20 docs | **Implementado e homologado (período experimental `TESTE` → transição automática `PRO`)** |
| **Frente 4 — MOY Control Center (01-A / 02)** | `origin/feat/moy-control-center-etapa01-fundacao` | `192a9585b86d42f0af4f3cab092d5fdb0b3cfd5a` | Etapa 01-A integrada (18 módulos + Manutenção P0 Landing Page + `/gestao/provedores-questoes`). Etapa 02 (`feat/moy-control-center-etapa02-gestao-essencial` em `src-control-center`) possui arquivos não commitados preservados intactos aguardando encerramento para merge final. | **Etapa 01-A: Implementado e homologado · Etapa 02: Bloqueado por dependência (em andamento em `src-control-center`)** |

---

## 2. Arquitetura Única Consolidada (Sem Motores Concorrentes)

- **Universal Question Engine (`backend/app/services/universal_question_engine.py`):** Coordenador pedagógico único (seleção, modalidade histórica vs inédita, fail-closed sem fontes, validação, entrega). Conecta-se ao Question Gateway exclusivamente via `MoyQuestionGatewayPortAdapter(QuestionGatewayPort)`.
- **MOY Question Gateway (`backend/app/services/question_gateway/*`):** Camada exclusiva de acesso externo, normalização, sanitização anti-XSS/SSRF/Prompt Injection, cache técnico <= 30d (`ck_eqc_max_30d_ttl`), cotas duais + diárias, reconciliação, transição automática `TESTE → PRO`, licenciamento Cláusulas 1–7 e histórico ID-only.
- **MOY Intelligence Engine (`moy_intelligence_engine.py` + `autonomous_hack_pipeline.py` + `adversarial_validator.py`):** Inteligência de banca, Hack de Banca, UFRN 151/2026 (32 análises + 30+2 questões + 8/16 combinatórias + Prova Didática) e generalização autônoma (CPNU 2 FGV).
- **MOY AI Orchestrator (`ai_orchestrator.py`):** Inventário autorizado (Gemini, Groq gratuito, Qwen 1.5B/7B, Ollama, BGE-M3, NVIDIA Nemotron Lightning/Parse, LiteLLM; **ZERO Grok xAI**).
- **MOY Document Provenance (`document_provenance.py`) & SSOT (`ssot_engine.py`):** Proveniência formal 10-dimensões (`015b`/`015c`) e isolamento de sessão/cargo/edital.
- **MOY Control Center:** 6 dimensões / 18 módulos preservados + Manutenção exclusiva da Landing Page + `Acervo & Conhecimento → Provedores de Questões`.

---

## 3. Árvore Alembic Consolidada (Cabeça Única Linear)

```
001_initial_schema -> ... -> 015 -> 015b (Provenance Triggers) -> 015c (Artifact Snapshot Scope) -> 016 (Intelligence Engine) -> 016_cc (Control Center Foundation) -> 017 (Question Gateway) [HEAD ÚNICO]
```

- **Teste em banco vazio (`moy_consolidated_empty_test`):** `001 → 017` **APROVADO (0 erros)**.
- **Teste de restauração de backup + upgrade (`moy_journey_staging_db_pre016.dump` → `moy_consolidated_restore_test`):** restaurado em `015` e atualizado `015 → 015b → 015c → 016 → 016_cc → 017` **APROVADO (0 erros)** — comprova compatibilidade de schema e recuperação real de backup em ambiente descartável.

---

## 4. Resultados Consolidados de Testes, Cobertura, Licenciamento e Segurança

1. **Suítes Pytest Consolidadas (`43 passed, 0 failed` em `3.92s`):**
   - `tests/test_ssot_homologation.py`: **TODOS OS 5 TESTES ANTERIORMENTE REPROVADOS RECUPERADOS E APROVADOS** (correção cirúrgica em `ssot_engine.py:2244` preservando validação real de retificação com `AsyncSession`).
   - `tests/test_question_gateway.py`: **8/8 PASSED**.
   - `tests/test_moy_intelligence_engine.py`: **5/5 PASSED** (incluindo 30 questões UFRN, validação adversarial e E2E PostgreSQL).
2. **Cobertura Real CPNU 2 — Bloco 9 Regulação (0 questões gastas via `/contagem`):**
   - Categoria 1 (Próprio CPNU 2 — FGV + `cargo=regulação` + 2025/2026): **`0`** → `GAP_HISTORICAL_PAPERS_PENDING` **PRESERVADO**.
   - Categoria 2 (FGV relacionadas ao programa): Direito Administrativo (`27`), Direito Constitucional (`11`).
   - Categoria 4 (FGV genéricas no acervo): **`27.267`**.
3. **Cobertura Real UFRN — Ciências Sociais (Edital 151/2026-PROGESP):**
   - COMPERVE (`bancaId=149`): `115` questões gerais; UFRN (`instituicaoId=4910`): `46` gerais; **COMPERVE/UFRN + Ciências Sociais/Sociologia: `0`** (lacuna de cobertura do fornecedor — jamais registrada como inexistência universal; acervo UFRN e 8/16 alternativas preservados integralmente).
4. **Consumo Real Acumulado na Homologação:**
   - Requisições via Gateway: `24` (orçamento acumulado: `250`) | Questões via Gateway: `8` (orçamento acumulado: `300`) | Reconciliação oficial: `4.977 / 5.000` mensal (`477 / 500` diário). **R$ 0,00 de despesa adicional.**
5. **Playwright Chromium 5 Resoluções (1920×1080, 1366×768, 1024×768, 768×1024, 390×844):**
   - `0` overflow horizontal, `0` console errors, `0` page errors, identidade visual `#EA731A` / `#082446` / `#F4F1E8` preservada.

---

## 5. Infraestrutura `misscat`, Credenciais, Pull Requests e Pendências Efetivas

- **Recursos `misscat` (2026-12-25):** Disco `187G/232G` (`85%`, `34G` livres — alerta mantido, sem builds duplicados); RAM `11Gi/23Gi` disponível; Swap `4.0Gi/4.0Gi` (`48Mi` livres — alerta operacional); produção 100% intacta.
- **Rotação de Credencial (Seção 16):** Como uma credencial da API das Questões foi compartilhada anteriormente em conversa, recomenda-se confirmar se a rotação no painel do fornecedor já foi concluída; caso ainda não tenha sido, executar `/home/olyvyus/moy/staging/set_api_das_questoes_staging_key.sh` no `misscat` após gerar nova chave no painel.
- **Pull Requests (Seção 17 & 31):** O utilitário `gh` CLI não está instalado em `misscat`, impossibilitando abertura automática via API GitHub sem token local. Instruções de abertura manual dos Draft PRs registradas no resumo executivo (sem merge definitivo).
- **Pendências Efetivas para Publicação Comercial:**
  1. Conclusão e commit da **Etapa 02 (Gestão Essencial)** em `src-control-center` e merge final em `integration/moy-consolidated-release-candidate`.
  2. Confirmação natural da transição automática `TESTE → PRO` após os 7 dias do período experimental.
  3. Build único integrado de frontend (`next build` + Vitest) após incorporação da Etapa 02, seguido de autorização expressa do proprietário antes de qualquer merge ou publicação em `moy.ia.br`.

---

## 6. Estratégia de Rollback

- Produção (`concurso-ia` / `concurso-postgres` / `olivio.com.br`) permanece intocada em `64747398`.
- Em staging, rollback imediato via troca de container/tag para `moy-backend-staging:5603137` e restauração do dump validado (`moy_journey_staging_db_pre016.dump`).
- Em caso de encerramento da assinatura da API das Questões, `POST /api/v1/question-gateway/admin/providers/api_das_questoes/cache/purge` (`scope=full_provider_wipe`) elimina todo conteúdo externo em segundos mantendo histórico ID-only.
