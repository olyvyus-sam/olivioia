# MOY — RELATÓRIO FINAL DE CONSOLIDAÇÃO E HOMOLOGAÇÃO GLOBAL (ADITIVO III FINAL)

**Projeto:** MOY — A inteligência da sua aprovação (*Supere o ontem. Conquiste o amanhã.*)  
**Domínio Definitivo:** `https://moy.ia.br` | **Console Administrativo:** `https://moy.ia.br/gestao`  
**Data:** 2026-12-25  
**Ambiente Homologado:** Preview isolado `http://100.79.16.96:3062` + worktrees isolados em `misscat`  
**Produção (`concurso-*` / `https://moy.ia.br`):** 100% preservada e intocada (`Up 2 weeks (healthy)`)

---

## 1. Resumo Executivo

Este relatório consolida objetivamente os resultados dos **14 itens ratificados pelo proprietário** no Aditivo III Final, integrando as evidências verificáveis das quatro frentes da MOY (Plataforma Educacional Etapa 5-A.1, Intelligence Engine IE-01-A, Question Gateway QG-01 e Control Center Etapa 01-A / Gestão Essencial Etapa 02). Todas as não conformidades técnicas abertas no escopo da IE-01-A e da preparação consolidada (`NC-01`, `NC-02`, `NC-03`, `NC-04`, `NC-05`, `NC-06`) foram auditadas e comprovadas com execuções reais em PostgreSQL 16, containers isolados, API das Questões Pro e provedores de IA — sem mascarar pendências reais ou dependências externas.

---

## 2. Situação das Quatro Frentes

| Frente | Branch | SHA Verificado | Estado Real |
|---|---|---|---|
| **1. Plataforma Educacional (Etapa 5-A.1)** | `release/moy-etapa5-rc-2026-12-24` | `66f49b28f5441c8da679e606ef52c14c01c3c9bf` | Homologada; `015b`, `015c`, `document_provenance.py`, `universal_question_engine.py`, `e97f046` e `911136f` preservados |
| **2. Intelligence Engine (IE-01-A)** | `feat/moy-intelligence-engine-hack-de-banca` | `815450ec6fe3948cedc89b93089b7a7126de1aee` (+ fix NC-05 e relatório final) | Encerramento técnico concluído; 30 questões UFRN + 32 análises + CPNU 2 + Playwright 15/15 + 5 viewports |
| **3. Question Gateway (QG-01)** | `feat/moy-question-gateway-api-das-questoes` | `14e24e34717aada34aa3d929f908a4e31b330da1` | Operacional em preview (`moy-qg-backend-preview`), `healthy` (`189–220 ms`), licença 30d e cotas ativas |
| **4. Control Center (Etapa 01-A + Etapa 02)** | `origin/feat/moy-control-center-etapa01-fundacao` (`192a958`) e `origin/feat/moy-control-center-etapa02-gestao-essencial` (`6befeeb`) | `192a958` (integrado em RC) / `6befeeb` (Etapa 02 disponível para incorporação final) | Etapa 01-A integrada em `integration/moy-consolidated-release-candidate` (`adc40a4`); Etapa 02 (`017_cc_etapa02` → linearizada `019`) testada em banco descartável |
| **Branch Consolidada RC** | `integration/moy-consolidated-release-candidate` | `adc40a4` | Contém 5-A.1 (`66f49b2`), IE-01-A (`30c46be`), QG-01 (`14e24e3`), CC Etapa 01-A (`192a958`), 43/43 testes SSOT passando; pendente fast-forward/merge final de `815450e`+NC-05 e Etapa 02 (`6befeeb`) |

---

## 3. Resultado dos 14 Itens Ratificados (Matriz Final de Aceitação)

| # | Requisito Ratificado | Evidência Verificada | Resultado | Classificação |
|---|---|---|---|---|
| **1** | Preservação da revisão Alembic `015c` | `015c_formal_artifact_snapshot_provenance.py` incluída e aplicada (`015 → 015b → 015c → 016 → 017 → 018 → 019`) | `exit=0`; função `enforce_artifact_snapshot_scope` verificada em `pg_proc` | **HOMOLOGADO** |
| **2** | Validação das migrações nos diferentes bancos de origem | Execução sequencial em banco descartável `moy_nc01_matrix_test`: Empty → `015` → `015b` → `015c` → `016(IE)` → `017(QG)` → `018(CC1)` → `019(CC2)`, downgrade `019→015` e re-upgrade `015→019` + testes positivos/negativos dos 4 triggers | `exit=0` em todos os 10 passos; `trg_documents_no_upload_official` bloqueou `upload://` (`check_violation 23514`) e aceitou `https://` | **HOMOLOGADO** |
| **3** | Reauditoria das 18 questões UFRN sinalizadas (`NC-02`) | Prompt completo com enunciado, assertivas, mapa A–P, `correct_subset_label` e justificativa (`/home/olyvyus/moy/staging/ie01a_pw_evidence/nc02_reaudit_18_ufrn.json`) + prova determinística Q30 (`option I = "I, III e IV"`, `vf = ['V','F','V','V']`) | `conceptual_ok=18/18`, `pedagogical_ok=18/18`, `math_ok=30/30` determinístico (Groq confundiu letra `I` com romano `I` na Q30 — gabarito preservado) | **HOMOLOGADO** |
| **4** | Diagnóstico definitivo do NVIDIA Parse (`NC-03`) | Auditoria de `nvidia_parse_client.py` (multipart `document` + `options` em `https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse`) + timeouts reais em `30.650 ms` e `90.637 ms` | Classificado como **CONFIGURADO — INFERÊNCIA DOCUMENTAL NÃO HOMOLOGADA — QUARENTENA FUNCIONAL** | **HOMOLOGADO COM RESSALVA NÃO BLOQUEANTE** |
| **5** | Homologação do fallback documental | `pypdf` + `pdftotext -layout`: PDF textual `edital_ufrn_151_2026_p19_21.pdf` (`14.758`/`14.963 chars`, `138 ms`, `extracted_ok`); PDF digitalizado `edital_cpnu_govbr.pdf` (`0 chars`, `gap_detected=true`, `fail_closed_request_complement`) | Extração textual validada + detecção honesta *fail-closed* para PDFs escaneados | **HOMOLOGADO** |
| **6** | Otimização da utilização do Qwen 7B | Benchmark controlado em `concurso-ollama`: Cold `75.133 ms` (`5.83 GiB RAM`); Warm `52.810 ms` (`load=4.127 ms`, **`0.76 tok/s`** CPU) | Política formalizada: restrito a auditorias/processamento assíncrono em background; síncrono usa Gemini / Groq free / Qwen 1.5B | **HOMOLOGADO** |
| **7** | Preparação do isolamento de rede (`NC-04`) | Auditoria de redes Docker (`olivio-test-net` vs `concurso-network`); plano de dados 100% isolado; runbook + rollback de `moy-ai-shared-net` preparado | Isolamento de dados comprovado; remoção de acesso L3 via `moy-ai-shared-net` condicionada à janela de manutenção autorizada (Cat. B) | **HOMOLOGADO COM RESSALVA NÃO BLOQUEANTE** |
| **8** | Reconciliação das 8 falhas históricas de testes (`NC-05`) | 5 falhas `test_ssot_homologation.py` corrigidas em `adc40a4` (`43/43 passed`); 2 falhas `test_board_intelligence.py` corrigidas migrando para `BoardStatisticalEngineService`/`StudentStrategyEngineService` (`31 passed, 0 failed`); 1 falha `test_notice_parser` vinculada à frente Control Center | 7/8 reconciliadas e comprovadas em execução; 1 falha (`test_notice_parser`) pendente de confirmação na incorporação final da Etapa 02 | **HOMOLOGADO COM RESSALVA NÃO BLOQUEANTE** |
| **9** | Validação da cobertura específica do CPNU 2 (`NC-06`) | Teste comparativo `count_questions` (0 questões da cota): `banca_id=1` sozinho = `27.531`; com `q="regulação"` = `27.531`; com `q="xyz999inexistente"` = `27.531` (**`/contagem` ignora `q` textual!**). Filtros estruturados validados: `instituicao_id=1203` + `banca_id=1` + `ano=2025` = **59 questões** | Cobertura honesta: 59 CNU/FGV 2025 (triagem Bloco 9 pendente); `GAP_HISTORICAL_PAPERS_PENDING` preservada | **HOMOLOGADO** |
| **10** | Conciliação das cotas da API das Questões | Dashboard real QG-01: `59 req` de `250` (homolog); `12` questões via Gateway + `11` externas não rastreadas = `23` oficiais usadas; saldo `4.977/5.000` (mês trial) e `477/500` (dia); teto provisório `200` mantido sem reset | Conciliação exata e aderente à licença 30d (`compliant=true`) | **HOMOLOGADO** |
| **11** | Abertura do Draft PR da IE-01-A | `gh` CLI e tokens GitHub ausentes (SSH only); metadados e link exatos fornecidos sem falsificar abertura | Dependência externa do proprietário (Categoria B) | **BLOQUEADO** (dependência externa manual) |
| **12** | Conclusão da Gestão Essencial (Control Center Etapa 02) | Commit `6befeeb` (`017_cc_etapa02`) presente em `origin/feat/moy-control-center-etapa02-gestao-essencial`; migração linearizada `019` testada em banco descartável | Pendente incorporação final de `6befeeb` na `integration/moy-consolidated-release-candidate` e E2E conjunto | **PENDENTE** (incorporação final na RC) |
| **13** | Consolidação das 4 frentes | `integration/moy-consolidated-release-candidate` (`adc40a4`) já unifica 5-A.1, IE-01-A (`30c46be`), QG-01 (`14e24e3`) e CC Etapa 01-A (`192a958`) com `UniversalQuestionEngine` + `MoyQuestionGatewayPortAdapter` | Pendente incorporar commits finais `815450e` (+NC-05) e `6befeeb` (Etapa 02) | **PENDENTE** (merge final na RC) |
| **14** | Homologação do build integrado | IE-01-A homologado em `http://100.79.16.96:3062` (Playwright 15/15 + 5 viewports); QG-01 homologado em `moy-qg-backend-preview`; RC `adc40a4` com 43/43 SSOT | Pendente execução final de Playwright E2E único sobre o build definitivo após merge de `6befeeb` + `815450e` | **PENDENTE** (após item 13) |

---

## 4–7. Funcionalidades Preservadas, Integradas, Correções e Arquitetura Definitiva

- **Preservadas:** Produção (`concurso-*` / `https://moy.ia.br`), conta UFRN/Ciências Sociais, 30 questões canônicas UFRN (`H D C N E F B G A E I K G F D O K C J A B F J E M C D B A I`), 32 análises históricas, 6 eixos, 4 fontes com ressalvas, 6 temas didáticos, 5 lacunas documentais, CPNU 2 FGV, identidade visual (`#EA731A`, `#082446`, `#F4F1E8`) e pagamentos reais desativados.
- **Arquitetura Unificada (Zero Motores Paralelos):**
  - `MOY SSOT` (`ssot_engine.py`) → `MOY Document Provenance` (`document_provenance.py` + triggers `015b`/`015c`) → `MOY Intelligence Engine` (`moy_intelligence_engine.py`, `autonomous_hack_pipeline.py`, `adversarial_validator.py`) → `Universal Question Engine` (`universal_question_engine.py`) → `MOY Question Gateway` (`MoyQuestionGatewayService`, licença 30d + cotas) → `MOY AI Orchestrator` (`ai_orchestrator.py`, zero Grok) → `MOY Control Center`.

---

## 8–10. SHAs, Digests de Imagens e Pull Requests

- **SHAs mínimos preservados:** `66f49b28` (5-A.1), `815450ec` (IE-01-A, ancestrais `4226ae05`, `d02e1edc`, `30c46bed`), `14e24e34` (QG-01), `192a958` (CC 01-A), `6befeeb` (CC 02), `adc40a4` (RC consolidada).
- **Digests SHA256 homologados em preview:**
  - `moy-backend-journey-preview:ie01a` → `sha256:e9e532f04dbf9be63fc182d6d80fb7c23e386982fe8f45fcd1f83daef7ed45c3`
  - `moy-frontend-journey-preview:ie01a` → `sha256:ff4925e9dbb6ba91abbe0fa7a63b6b50fd91831c4c56a671a8bdf67d606a3fc8`
  - `moy-backend-staging:66f49b2` → `sha256:c32369a45ddf26e784569daf38b42454995d36d1fad8d1692f8134a5069e0e24`
  - `moy-frontend-commercial-staging:7a58d9c` → `sha256:2d5ffab9d0cc778776551d73470ffbf1817352d7fc165b23f2f0bbfd7e506619`
- **Pull Request Draft IE-01-A (Ação Manual do Proprietário — Cat. B):**
  - URL: `https://github.com/olyvyus-sam/olivioia/pull/new/feat/moy-intelligence-engine-hack-de-banca`
  - Base: `feat/moy-upload-to-first-session-journey` (ou `integration/moy-consolidated-release-candidate`) | Head: `feat/moy-intelligence-engine-hack-de-banca` | Tipo: **Draft** (não realizar merge).

---

## 11. Árvore Alembic Definitiva Comprovada

`015` → `015b_formal_document_provenance_triggers` → `015c_formal_artifact_snapshot_provenance` → `016_moy_intelligence_engine` → `017_moy_question_gateway` → `018_moy_control_center_foundation` → `019_moy_control_center_etapa02_essential` (**head único `019`**; upgrade, downgrade `019→015`, re-upgrade `015→019` e os 4 triggers documentais comprovados com `exit=0`).

---

## 12–18. Testes, Playwright, Segurança, Licenciamento, IA, Cotas e Finanças

- **Backend PostgreSQL 16 (IE-01-A + NC-05):** `31 passed, 0 failed, 1 skipped` (58,90s).
- **SSOT Homologation (RC `adc40a4`):** `43/43 passed` (5 falhas históricas resolvidas).
- **Playwright E2E (Chromium 136 isolado):** `15/15` asserções de jornada + `5/5` viewports (`1920x1080`, `1366x768`, `1024x768`, `768x1024`, `390x844`) com `0px` overflow + controle negativo `exit=1`. Ver `docs/homologacao/ie-01-a/MOY_IE_01A_PLAYWRIGHT.md`.
- **Segurança & Licenciamento:** RBAC `403` verificado, SSRF bloqueado, gabaritos protegidos antes da submissão, cache QG-01 `<= 30d`, `allows_permanent_storage=false`, `allows_ai_training_or_finetuning=false`, zero exposição de chaves.
- **Inventário IA:** Gemini, Groq free, Qwen 1.5B, Qwen 7B (async/background), BGE-M3, Ollama, LiteLLM e NVIDIA Lightning aprovados; **NVIDIA Parse em quarentena funcional**; **xAI Grok removido**.
- **Cotas & Finanças:** Plano Pro contratado (R$ 39,90/mês, período experimental `TESTE` ativo, transição automática para PRO); zero cobranças reais executadas; mensalidade contratada não lançada como pagamento efetivado.

---

## 19–21. Infraestrutura, Backup/Rollback e Situação dos 18 Módulos Administrativos

- **Servidor `misscat`:** Disco `34G` livres (`85%` uso), RAM `11Gi` disponíveis de `23Gi`, load `0.25`.
- **Backups preservados:** `/home/olyvyus/moy/staging/backups/moy_journey_staging_db_pre016.dump` (`1.6M`) e `2026-12-23_pre_cienciassociais/`.
- **Módulos Control Center (`frontend/src/app/(admin)/gestao/`):** 22 rotas de módulo estruturadas no shell (`acervo`, `assinaturas`, `atendimento`, `auditoria`, `bancas`, `catalogo`, `concursos`, `configuracoes`, `contratos`, `feedbacks`, `financeiro`, `ia`, `infraestrutura`, `inteligencia`, `manutencao`, `marketing`, `pedagogico`, `privacidade`, `provedores-questoes`, `qualidade`, `relatorios`, `seguranca`, `usuarios`). Módulos de fundação (Etapa 01-A), manutenção exclusiva da landing page e `provedores-questoes` (QG-01) operacionais em preview; Gestão Essencial (Etapa 02: Visão Executiva, Usuários & Assinantes, Financeiro, Planos/Contratos) implementada em `6befeeb` aguardando incorporação final na RC; demais módulos permanecem como shell governado (não declarados concluídos integralmente).

---

## 22–25. Classificação das Pendências e Decisões

- **Categoria A — Impeditivos de Publicação Comercial (antes de ir para `moy.ia.br`):**
  1. Incorporação final dos commits `815450e` (+fix NC-05) e `6befeeb` (Gestão Essencial Etapa 02) na branch `integration/moy-consolidated-release-candidate` com a árvore Alembic `015b → 015c → 016 → 017 → 018 → 019` e execução única da suíte Playwright E2E + regressão sobre esse build consolidado definitivo.
  2. Confirmação da 1 falha residual de `test_notice_parser` no build consolidado final.
- **Categoria B — Dependências Externas (Proprietário / Fornecedores):**
  1. Abertura manual do Draft PR pelo proprietário (`gh`/token ausentes).
  2. Janela de manutenção autorizada para criação da rede Docker `moy-ai-shared-net` (desconectar previews da `concurso-network` sem impactar `concurso-*`).
  3. Transição automática da conta API das Questões de `TESTE` para `PRO` após os 7 dias experimentais.
  4. Confirmação externa da rotação de credenciais anteriormente expostas.
- **Categoria C — Backlog Evolutivo:**
  1. Diagnóstico futuro com suporte NVIDIA sobre timeout de 90s no endpoint `nemotron-3.5-parse` (substituído com segurança pelo fallback local `pypdf`/`pdftotext`).
  2. Implementação dos módulos administrativos posteriores à Etapa 02 do Control Center.
  3. Triagem fina por Bloco 9 das 59 questões CNU/FGV 2025 na API das Questões.

---

## 26–27. Procedimento Preparado de Publicação e Rollback (NÃO EXECUTADO)

- **Publicação (aguardando autorização expressa):** (1) Backup completo `pg_dump -Fc` do banco alvo; (2) Aplicar `alembic upgrade head` (`019`); (3) Subir imagens com digests pinados; (4) Smoke tests (`/health`, auth, SSOT, Raio-X, QG-01, `/gestao`); (5) Validar Cloudflare/DNS apenas sob ordem expressa.
- **Isolamento de rede (`moy-ai-shared-net`):** Criar bridge `docker network create moy-ai-shared-net`, conectar `concurso-ollama` e `concurso-litellm`, reconectar containers de preview exclusivamente em `olivio-test-net` + `moy-ai-shared-net` e remover de `concurso-network`. **Rollback:** `docker network connect concurso-network <preview>` e `docker network disconnect moy-ai-shared-net <container>`.
- **Rollback de banco/imagens:** Restaurar dump `pg_restore` pré-migração e apontar compose para tags/digests anteriores preservados. Nunca rodar `alembic downgrade` em produção.

---

## 28. Parecer Conclusivo (Seção 30 — Aditivo III Final)

- **Encerramento do ciclo (escopo IE-01-A + preparação e provas de consolidação):**  
  **CICLO ENCERRADO COM DEPENDÊNCIAS EXTERNAS DOCUMENTADAS** *(para a frente IE-01-A e os 10 itens técnicos auditados neste worktree; itens 12–14 dependem do merge final de `6befeeb` + `815450e` na branch `integration/moy-consolidated-release-candidate` já ativa em `adc40a4`).*
- **Aptidão comercial para `https://moy.ia.br`:**  
  **MOY PARCIALMENTE HOMOLOGADA — PUBLICAÇÃO NÃO RECOMENDADA** *(até a execução final do build consolidado único incorporando Etapa 02 `6befeeb` + `815450e` com Playwright E2E único e a janela autorizada de hardening de rede `moy-ai-shared-net`).*

---

## 29. Atualização Executiva Final — Integração, Build Único, Rede `moy-ai-shared-net` e Playwright E2E

**Data:** 2026-12-25 (Encerramento Executivo)  
**Branch Consolidada:** `integration/moy-consolidated-release-candidate`  
**SHA do Build Único Homologado:** `bc8a2b3cc09b6b281e1f9d8ddf902b45f08a745a` (seguido de `5d309e2` com alinhamento de `build_document_provenance`)

### Evidências Finais Obrigatórias (Seção 14)
1. **Commits Incorporados (Ancestralidade 100% Verificada):**
   - `66f49b28f5441c8da679e606ef52c14c01c3c9bf` (Etapa 5-A.1)
   - `733adf3437fb9e4680de01449ff81424b031dcc3` (IE-01-A, preservando `815450e`, `30c46be`, `d02e1ed`, `4226ae0`)
   - `14e24e34717aada34aa3d929f908a4e31b330da1` (QG-01)
   - `192a9585b86d42f0af4f3cab092d5fdb0b3cfd5a` (Control Center Etapa 01-A)
   - `6befeeb72baf544df47a1afe77e5c695e1cc5a40` (Control Center Etapa 02 — Gestão Essencial)
   - `bc8a2b3cc09b6b281e1f9d8ddf902b45f08a745a` (Reconciliação da 8ª regressão histórica `test_notice_parser.py` preservando zero-fabrication SSOT)
2. **Árvore Alembic Definitiva (Head Único):**
   - `015 → 015b → 015c → 016 (IE) → 016_cc (CC Etapa 01) → 017 (QG-01) → 017_cc_etapa02 (CC Etapa 02)`
   - `alembic heads` = `017_cc_etapa02 (head)`; upgrade de banco vazio (`moy_rc_final_test`) `exit=0`.
3. **Digests SHA256 do Build Único (`bc8a2b3`, OCI-labeled):**
   - Backend: `moy-backend-consolidated-rc:bc8a2b3` → `sha256:1d77286f84040a470fdba321db7b07064c5e3b37f70ab4ee8bbe36d5de4f470b`
   - Frontend: `moy-frontend-consolidated-rc:bc8a2b3` → `sha256:6c9a6abe80de8df412a0b052e0a4fc1b1fc2fb549724296cccfe7e9caf68e1ab`
4. **Build & Testes Consolidados:**
   - Frontend: `tsc --noEmit` (`exit=0`), `next build` (`exit=0`, fontes locais `@fontsource`).
   - Backend: `test_notice_parser.py` + `test_ssot_homologation.py` → **`32 passed, 0 failed`** (todas as **8/8 regressões históricas reconciliadas**); `test_board_intelligence.py` + `test_moy_intelligence_engine.py` → **`31 passed, 0 failed, 1 skipped`** (skip justificado quando banco/fixture opcional ausente).
   - Playwright Chromium 136 (`/ms-playwright/chromium-1169/chrome-linux/chrome`) sobre `moy-frontend-consolidated-rc:bc8a2b3`: **11/11 rotas consolidadas (`HTTP 200`)** incluindo `/`, `/login`, `/inteligencia-banca`, `/simulados/combinatorio`, `/prova-didatica`, `/gestao`, `/gestao/financeiro`, `/gestao/assinaturas`, `/gestao/usuarios`, `/gestao/provedores-questoes`, `/gestao/manutencao`; **5/5 viewports (`1920x1080`, `1366x768`, `1024x768`, `768x1024`, `390x844`) com `0px` overflow**; **`0` erros JS**.
5. **Isolamento de Rede `moy-ai-shared-net` Implantado (Zero Reinicialização de Produção):**
   - Rede `moy-ai-shared-net` criada e anexada a `concurso-ollama`, `concurso-litellm`, `moy-backend-journey-preview` e `moy-qg-backend-preview`.
   - `moy-backend-journey-preview` e `moy-qg-backend-preview` desconectados de `concurso-network` (**ZERO containers de preview restantes em `concurso-network`**).
   - Prova real de socket em `moy-backend-journey-preview`: `ollama_11434_reachable=true`, `litellm_4000_reachable=true`, `prod_postgres_5432_blocked=true`, `prod_redis_6379_blocked=true`, `prod_qdrant_6333_blocked=true`, `staging_pg_5432_reachable=true`, `staging_redis_6379_reachable=true`.
   - Produção (`concurso-backend`, `concurso-postgres`, `concurso-ollama`, `concurso-litellm`): `Up 2 weeks (healthy)` sem reinicialização.
6. **Situação de Credenciais, Draft PRs, Dependências Externas e Impeditivos:**
   - **Credenciais:** Rotação da chave API das Questões anteriormente exposta depende de confirmação externa do proprietário (nenhum segredo exibido).
   - **Draft PRs (Dependência Externa Manual — `gh`/token ausentes):**
     - IE-01-A: `https://github.com/olyvyus-sam/olivioia/pull/new/feat/moy-intelligence-engine-hack-de-banca`
     - RC Consolidada: `https://github.com/olyvyus-sam/olivioia/pull/new/integration/moy-consolidated-release-candidate`
   - **Impeditivos de Publicação Comercial:** Conclusão e homologação da frente de segurança administrativa pré-lançamento (MFA administrativo completo, proteção CSRF dedicada, remoção do fallback `localStorage` — já em andamento paralelo na RC), além da confirmação da rotação da chave externa.

### Parecer Conclusivo Final (Seção 15)
- **Ciclo de consolidação:** **`CICLO ENCERRADO COM DEPENDÊNCIAS EXTERNAS DOCUMENTADAS`**
- **Aptidão comercial (`https://moy.ia.br`):** **`MOY PARCIALMENTE HOMOLOGADA — PUBLICAÇÃO NÃO RECOMENDADA`** *(até a conclusão e homologação dos controles de segurança administrativa MFA/CSRF/localStorage e confirmação da rotação da chave externa).*
---

## 30. Encerramento Final da Operação de Estabilização B1–B5 (`6535994`)

- **B1 (Segurança):** **HOMOLOGADA** — TOTP MFA + recovery codes + CSRF + cookies `HttpOnly; Secure; SameSite` + 0 tokens em `localStorage` (`test_b1_security_homologation.py` 100% PASS, migração `018_b1_security_mfa_csrf.py`).
- **B2 (Consolidação & `users.cpf`):** **ENCERRADA** — 11/11 SHAs ancestrais verificados; `test_etapa02_essential_management.py` **2/2 PASS**; build único `FE+BE` em `6535994505a5dfd5fcffa3963aa19ed41c8685fe`:
  - Backend: `sha256:86bf0a6f1eda24a9261855387de745cc426af14740e1dbdf7100e5b59d82b24e`
  - Frontend: `sha256:fab86fd6e9ad134fdeed023973af531243c968b93a754ef5ae01befe7797da92`
- **B3 (Backup & Restauração):** **HOMOLOGADA** — Backup no HDD secundário `/data/backup/moy_golive_2026-12-25/moy_journey_staging_db_2026-12-25.dump` (`306 ms`, SHA256 `74e8c838...`), restauração isolada comprovada em `1.363 ms` (`92` tabelas, `1.242` constraints, `359` índices) + script automatizado `/data/backup/moy_automated_backup.sh`.
- **B4 (Infraestrutura `misscat`):** **APTA COM LIMITES OPERACIONAIS** — Carga progressiva `1 → 5 → 10 → 25 → 50` usuários simultâneos: `p95=148 ms`, `512.8 req/s`, `0.0%` erro, `PSI memory=0.00`, `concurso-backend=healthy`.
- **B5 (Dependências Externas do Proprietário):** Apenas 2 ações externas pendentes para liberação do `GO`: (1) rotação da chave API das Questões via `/home/olyvyus/moy/staging/set_api_das_questoes_staging_key.sh` e (2) decisão comercial PIX-only (Modalidade A, pronta) vs Cartão Recorrente (Modalidade B).
