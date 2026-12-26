# MOY — CONSOLIDAÇÃO: PROVENIÊNCIA DOCUMENTAL E SSOT

**Data:** 2026-12-25  
**Frentes Coordenadas:** IE-01-A (`feat/moy-intelligence-engine-hack-de-banca`) + Etapa 5-A.1 (`release/moy-etapa5-rc-2026-12-24`, SHA `6542fd0`)

---

## 1. Consolidação da Proveniência Documental (Fonte Única de Verdade)

A auditoria entre as branches confirmou que **não há duplicação conflitante**, e sim evolução convergente pronta para unificação na branch temporária de integração:

| Camada | Implementação Consolidada | Origem | Papel |
|---|---|---|---|
| **Triggers PostgreSQL** | `backend/alembic/versions/015b_formal_document_provenance_triggers.py` (`trg_documents_no_upload_official`, `enforce_verified_ssot_evidence`, `enforce_verified_topic_evidence`) | Etapa 5-A.1 (`5e15981`) | Bloqueia fisicamente no banco `official_verification_status='verified'` com `official_source_url` começando por `upload://` (erro `23514`) |
| **Serviço Formal 10 Dimensões** | `backend/app/services/document_provenance.py` (`build_document_provenance`, `is_real_institutional_url`, `is_synthetic_document`) | Etapa 5-A.1 (`6542fd0`) | Separa origem declarada, integridade SHA-256, extração, validação estrutural, validação programática, verificação oficial, revisão humana, elegibilidade pedagógica e estado sintético |
| **Pipeline Autônomo 6 Estados** | `backend/app/services/autonomous_hack_pipeline.py` (`DOCUMENT_PROVENANCE_STATES`) | IE-01-A (`30c46be`) | Classifica documentos do Raio-X da Banca em 6 estados (`uploaded`, `integrity_checked`, `text_extracted`, `structurally_validated`, `syllabus_validated`, `official_source_confirmed`) sem promover upload/hash a oficial |

### Regra de Unificação na Branch de Consolidação
1. Adotar `backend/app/services/document_provenance.py` + `015b_formal_document_provenance_triggers.py` como **módulo único de proveniência** de toda a MOY.
2. Fazer `autonomous_hack_pipeline.py` consumir `is_real_institutional_url` e `build_document_provenance` diretamente, mantendo correspondência 1:1 dos 6 estados operacionais com as 10 dimensões formais.
3. **Proibição absoluta:** Nenhum endpoint ou importador pode gravar `official_source_url='upload://edital/<sha256>'` com `official_verification_status='verified'`. Documentos sintéticos permanecem marcados como `synthetic_isolated`.

---

## 2. Consolidação do SSOT (Contexto Ponta a Ponta)

A cadeia completa de contexto foi verificada e compartilhada entre IE-01-A e Etapa 5-A.1 (commit `c977ee1` presente na base de `src-question-gateway` e `6542fd0` em `src-etapa5-rc`):

`Notice` → `Exam` → `Position` → `ExamSsotSnapshot` → `Discipline` (`evidence_document_id`, `evidence_excerpt`, `evidence_page`) → `Topic` → `StudyPlan` (`ssot_snapshot_id`) → `StudyPlanItem` (`discipline_id`, `topic_id`) → `StudySession` → `SimulatedExam` → `Question` → `SimulatedExamAttempt` → `MoyErrorNotebookEntry`.

- O erro `HTTP 422 SYLLABUS_PENDING_VALIDATION` em `POST /api/v1/study-sessions/{id}/simulado` foi endereçado propagando `discipline_id` e `topic_id` validados pelo SSOT para `StudyPlanItem` e roteando a geração de questões para o motor unificado (`UniversalQuestionEngine` + `MOY Intelligence Engine`).
- **Nenhum backfill foi executado em produção.**
- **Referência cruzada:** Ver `docs/homologacao/ie-01-a/MOY_IE_01A_PROVENIENCIA_DOCUMENTAL.md` e `MOY_IE_01A_INTEGRACAO_SSOT.md`.
