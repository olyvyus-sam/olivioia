# MOY_QG_01_NORMALIZACAO.md

**Etapa:** MOY-QG-01 — Normalização e Modelo Canônico

## 1. Modelo Canônico (`CanonicalQuestion` + `ExternalQuestionCache`)
Mapeamento fiel sem inventar campos ausentes:
- Identificadores: `provider_code`, `external_id`, `source_code` (`externalId`).
- Proveniência: `origin_classification` (`external_commercial` | `external_authorial_synced`), `is_officially_verified = False` (nunca promovida automaticamente a fonte oficial).
- Conteúdo: `statement_html_raw` preservado, `statement_html_sanitized`, `statement_text_plain`, `base_text_*` (`textoBase`), `options_json`, `image_url`, `has_table`, `has_assertions`.
- Formatos preservados: `certo_errado`, `multipla_escolha_4`, `multipla_escolha_5`, `multipla_escolha_8`, `multipla_escolha_16`, `combinatoria`.
- Metadados: `board_*`, `institution_*`, `exam_name`, `year`, `job_names_json`, `level`, `difficulty`, `subject_*`, `topic_*`, `area_name`, `scope_name`, `is_annulled`, `is_outdated`, `is_rectified`, `validation_status`, `content_hash` (SHA-256).

## 2. Amostra Real Normalizada (COMPERVE & FGV)
7 questões reais ingeridas e normalizadas (`90769`, `90770`, `110258` COMPERVE; `46300`, `46313`, `46367`, `46341` FGV), todas `validation_status = valid`, `is_officially_verified = false`, `question_format = multipla_escolha_4`.
