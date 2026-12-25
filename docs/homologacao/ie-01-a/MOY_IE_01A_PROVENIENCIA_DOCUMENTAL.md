# MOY IE-01-A — Proveniência Documental (6 Estados)

- Implementada cadeia explícita de 6 estados em `DOCUMENT_PROVENANCE_STATES`:
  `uploaded` → `integrity_checked` → `extracted` → `structurally_validated` → `syllabus_validated` → `officially_verified`.
- Upload local ou hash SHA-256 **não** promovem automaticamente para `officially_verified`; apenas fontes com URL oficial validada contra SSRF (`official_source_url`) recebem estado `officially_verified`.
- Relatório secundário da UFRN permanece marcado explicitamente como `source_authority = "material_autoral_secundario"`, e todas as 30 questões inéditas carregam `is_official_exam_question = false`.
