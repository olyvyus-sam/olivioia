# MOY_QG_01_ARQUITETURA.md

**Etapa:** MOY-QG-01 — Arquitetura Agnóstica do MOY Question Gateway
**Branch:** `feat/moy-question-gateway-api-das-questoes`

## 1. Arquitetura em Camadas
1. **Adaptador de Fornecedor (`adapters/api_das_questoes.py`)**: implementa `QuestionProviderAdapter` (`base.py`), isolando completamente HTTP, headers, paginação e erros do fornecedor.
2. **Sanitização e Segurança (`sanitizer.py`)**: allowlist HTML (`p`, `blockquote`, `br`, `strong`, `em`, `u`, `img`), bloqueio SSRF em URLs, neutralização de Prompt Injection (`wrap_untrusted_question_for_ai`) e mascaramento de segredos.
3. **Validação e Quarentena (`validator.py`)**: validação estrutural, detecção de formatos (4/5/8/16/combinatória/C-E), SHA-256 determinístico (`content_hash`) e classificação `valid | quarantined | invalid_structure`.
4. **Conformidade de Licença (`license_guard.py`)**: TTL <= 30d, bloqueio de expirados, purge automatizado, bloqueio de treinamento/embeddings permanentes/exportação.
5. **Controle de Cotas e Resiliência (`quota_manager.py`)**: controle dual independente (requisições + questões mensais + cota diária), transição automática `TESTE -> PRO` com histórico, coalescência singleflight, burst 120/min, circuit breaker e alertas 50/75/90/95%.
6. **Mapeamento Taxonômico SSOT (`taxonomy_mapper.py`)** e **Motor Inteligente de Seleção Híbrida (`selection_engine.py`)**.
7. **Fachada Única (`gateway_service.py`)** e **API REST (`/api/v1/question-gateway/*`)**.

## 2. Coordenação com Frentes Existentes
- Baseada em `release/moy-etapa5-rc-2026-12-24` (`c977ee1`) com merge limpo (0 conflitos) de `feat/moy-intelligence-engine-hack-de-banca` (`6ffcddd`).
- Migração Alembic `017_moy_question_gateway.py` (`down_revision = "016"`), sem conflito com tabelas existentes; ao integrar futuramente com `src-control-center` (`016_moy_control_center_foundation.py`), basta merge revision Alembic sem sobreposição de tabelas.
