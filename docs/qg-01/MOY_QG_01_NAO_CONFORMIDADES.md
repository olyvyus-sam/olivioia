# MOY_QG_01_NAO_CONFORMIDADES.md

**Etapa:** MOY-QG-01 — Registro de Não Conformidades e Achados Corrigidos

## 1. Achados Identificados e Corrigidos Durante a Execução
1. **NC-QG01-01 (Corrigida):** `VERIFIED_SUBJECT_SEEDS` mapeava inicialmente `Direito Constitucional` para `materiaId=68` (que na API real é `Direito da Criança e do Adolescente`). Corrigido contra o catálogo oficial `/api/v1/materias`: `Direito Constitucional = 5`, `Direito Administrativo = 4`, `Língua Portuguesa = 134`, `ECA = 68`.
2. **NC-QG01-02 (Corrigida):** Cabeçalhos diários (`x-quota-questoes-dia-limite`, `x-quota-questoes-dia-restantes`) não constavam no `llms.txt` público, mas foram retornados na chamada real. Adaptador, modelo, migração `017`, `quota_manager` e Control Center atualizados para suportá-los nativamente.
3. **NC-QG01-03 (Registrada — Limitação do Fornecedor):** OpenAPI v1/v2 não expõe escrita REST para questões autorais (apenas painel web + leitura `origem=proprias`), e durante o período `TESTE` os cabeçalhos `X-RateLimit-*` não são enviados pelo servidor (tratados como `nao_disponibilizada_pelo_fornecedor`).

## 2. Não Conformidades Impeditivas em Aberto
- **Nenhuma não conformidade técnica impeditiva.**
- **Pendência contratual natural (não irregular):** acompanhar a transição automática de `x-plano: TESTE` para `x-plano: PRO` ao término do período experimental de 7 dias, já suportada automaticamente sem código ou reinício.
