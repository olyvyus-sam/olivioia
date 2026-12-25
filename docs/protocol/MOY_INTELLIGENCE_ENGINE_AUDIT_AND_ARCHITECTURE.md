# MOY Intelligence Engine — Auditoria, Arquitetura, Matriz de IAs e Rastreabilidade

**Data:** 25/12/2026  
**Branch:** `feat/moy-intelligence-engine-hack-de-banca`  
**Base SHA:** `06ff4474f7f09296da49821978d78e009cefd61c` (`feat/moy-upload-to-first-session-journey`)  
**Protocolo Permanente:** `docs/protocol/MOY_PROTOCOLO_HACK_DE_BANCA.md` (v1.0, SHA-256 `28432f4f3b3b9527975ce760400a9eaf2a7c4ba43d69ef051a2b58967f150d0c`)  
**Documento de Referência UFRN:** `backend/fixtures/ufrn_151_2026/Operacao_Hack_de_Banca_UFRN_151_2026.pdf` (44 págs., SHA-256 `4a5818579cbcdd91fc4d9139246cd9ba57eede292f95e431ded1b3413ea4cad2`)

---

## 1. Auditoria Integral do Ecossistema (Estado Inicial)

### 1.1 Infraestrutura & Isolamento
- **Produção (INTACTA):** `concurso-frontend`, `concurso-backend`, `concurso-postgres`, `concurso-redis`, `concurso-qdrant`, `concurso-litellm`, `concurso-ollama`, `concurso-mcp`. Nenhuma alteração realizada em produção.
- **Preview Isolado Utilizado:** `moy-backend-journey-preview` (`127.0.0.1:8052`), `moy-frontend-journey-preview`, `moy-journey-preview-guard` (`http://100.79.16.96:3062`), banco isolado `moy_journey_staging_db` em `olivio-test-pg:5432` (backup pré-migração salvo em `/home/olyvyus/moy/staging/backups/moy_journey_staging_db_pre016.dump`).
- **Baseline de Regressão Inicial:** 43/43 testes passando em `1.06s` (`test_upload_to_first_session_journey.py`, `test_nvidia_lightning_integration.py`, `test_moy_commercial_pricing_contract.py`).

### 1.2 Classificação Funcional & Matriz de Lacunas

| Módulo MOY | Estado Inicial | Lacunas Identificadas | Solução Implementada |
| :--- | :--- | :--- | :--- |
| **Raio-X da Banca** (`/inteligencia-banca`) | Parcialmente funcional | Faltava núcleo unificado por concurso (EVIDÊNCIA/INFERÊNCIA/HIPÓTESE, amostras separadas, 32 análises históricas, transposição, armadilhas, prioridades P1–P5, lacunas). | `MoyRaioXHub` + `/api/v1/intelligence/profile` consumindo `ContestIntelligenceProfile` e tabelas relacionadas. |
| **Banco de Questões** (`/questoes`) | Funcional (4/5 opções) | `QuestionTypeEnum` não suportava 8 ou 16 alternativas combinatórias nem metadados de assertivas. | Adicionados `multipla_escolha_8`, `multipla_escolha_16`, `combinatoria`; importadas 30 questões UFRN (25x16, 5x8) validadas adversarialmente. |
| **Simulados Inteligentes** (`/simulados/combinatorio`) | Parcialmente funcional | Sem endpoint `PATCH /draft` para pausar/retomar, sem julgamento individual de assertivas (erro conceitual vs combinatório). | Novo fluxo completo `GET` (sem gabarito) + `PATCH /draft` + `POST /submit` + `POST /generate` fundamentado + UI 4/5/8/16 alternativas. |
| **Tutor Virtual** (`/tutor` + Raio-X) | Parcialmente funcional | Não detectava nem bloqueava consultas sobre capítulos ausentes (ex.: Paugam caps. 4–20). | `build_tutor_grounding_response` com guarda determinística de lacunas + fallback controlado de provedores de IA. |
| **Caderno de Erros** (`/caderno-erros` + Raio-X) | Parcialmente funcional | Sem motivo informado pelo aluno, sem assertiva errada, sem predicado falsificador, sem ciclo 24h/72h/7d. | `ErrorNotebookEntry` + preenchimento automático pós-simulado/questão + `PATCH` para motivo e avanço 24h→72h→7d→concluído. |
| **Plano de Estudos** (`/cronograma` + Raio-X) | Funcional | Sem gerador de 4 ciclos semanais 120 min (45/30/30/15) + 24h/72h/7d integrados ao perfil do concurso. | `POST /api/v1/intelligence/study-plan/4-cycles` integrado ao `StudyPlan` / `StudyPlanItem` + SSOT Snapshot. |
| **Biblioteca Inteligente** (`/biblioteca` + Raio-X) | Parcialmente funcional | Sem controle estruturado de edição exigida vs consultada, cobertura de capítulos e ressalvas. | `BibliographySource` com as 4 obras UFRN e todas as ressalvas preservadas integralmente. |
| **Prova Didática** (`/prova-didatica`) | **Inexistente** | Nenhum backend ou frontend para concursos docentes (temas, plano de aula, arguição, cronômetro 50m, rubrica). | `DidacticTheme`, `DidacticRehearsal`, `/api/v1/intelligence/didactic/*` e página `/prova-didatica` (6 temas UFRN, rubrica 1+6+1+2=10, aviso de estimativa IA). |
| **Validação Adversarial** | Inexistente | Sem checagem matemática de 2^n subconjuntos, contaminação entre concursos ou prompt injection documental. | `adversarial_validator.py` + `AdversarialValidationLog` (bloqueia itens inválidos antes de persistir). |

---

## 2. Matriz de Responsabilidades das IAs (Verificada no Ambiente Real)

| Recurso | Natureza / Endpoint | Modelos Verificados | Responsabilidade | Limitações / Status Real |
| :--- | :--- | :--- | :--- | :--- |
| **Ollama** | Runtime local (`http://concurso-ollama:11434`) | `qwen2.5:7b-instruct-q4_K_M`, `qwen2.5:1.5b`, `bge-m3:latest` | Infraestrutura local privada, embeddings e fallback sem custo externo. | Runtime (não modelo independente); RAM/CPU compartilhadas. |
| **Qwen** | LLM local via Ollama (e LiteLLM) | `qwen2.5:7b-instruct-q4_K_M`, `qwen2.5:1.5b` | Extração estruturada, classificação taxonômica e revisão local privada. | Contexto menor que modelos frontier; usar contexto enxuto. |
| **Gemini** | Cloud API (`GEMINI_API_KEY`) | `gemini-flash-lite-latest` | Documentos extensos, síntese bibliográfica, tutor fundamentado e geração pedagógica. | Sujeito a cotas/rede; sem PII/segredos desnecessários. |
| **NVIDIA Nemotron 3.5 Lightning 30B-A3B** | Cloud API (`nvidia_lightning_client.py`, `integrate.api.nvidia.com/v1`) | `nvidia/nemotron-3.5-lightning-30b-a3b` | Revisão crítica independente e síntese rápida exclusivamente sobre fontes públicas. | Gate fail-closed de privacidade/PII; flag de staging. |
| **NVIDIA Nemotron 3.5 Parse** | Cloud API (`nvidia_parse_client.py`, `ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse`) | `nvidia/nemotron-3.5-parse` | Fallback estruturado de extração de PDFs/tabelas quando `pypdf` for insuficiente. | Gate fail-closed de privacidade e limite de concorrência/páginas. |
| **Groq / LiteLLM** | Gateway (`concurso-litellm`) | `olivio-fast`, `olivio-groq`, `olivio-local-7b` | Roteamento multi-provedor e fallback complementar. | Depende de disponibilidade do container e cotas upstream. |
| **Grok (xAI)** | Adaptador opcional (`api.x.ai/v1`) | — | Contestação independente complementar quando habilitado. | **`XAI_API_KEY` não configurada neste ambiente** (reportado honestamente na UI e API). |

---

## 3. Limitações Remanescentes Documentadas (Transparência Integral)

1. **Caderno DCS 076/2023 ausente:** Apenas gabarito/ata recuperados; excluído das estatísticas. As 32 análises históricas (027/2023 e 020/2019) são auditorias analíticas, não enunciados oficiais para resolução até obtenção dos cadernos originais.
2. **Serge Paugam (2015):** Cobertura integral restrita aos capítulos 1 a 3 (Parte I). Capítulos 4 a 20 bloqueados no Tutor e na geração de questões até obtenção do texto integral.
3. **Carlos Eduardo Sell:** Edição consultada (2010) difere da edição exigida no edital (2018); paginação não presumida como equivalente.
4. **Émile Durkheim (*A educação moral*):** Consultado no original francês (Félix Alcan, 1934, 18 lições); sem equivalência presumida de paginação com a edição Edipro 2018.
5. **SIGRH UFRN:** Quantidade definitiva de inscritos (condição >12 para prova escrita), eventuais retificações e calendário específico da área (período previsto 25/01–28/02/2027) devem ser conferidos diretamente no portal SIGRH.
6. **Grok (xAI):** Credencial `XAI_API_KEY` ausente no servidor; revisão independente suportada via NVIDIA Nemotron 3.5 Lightning e Qwen local.
