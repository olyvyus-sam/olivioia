# MOY_QG_01_AUDITORIA_API.md

**Projeto:** MOY — A inteligência da sua aprovação (`https://moy.ia.br`)
**Etapa:** MOY-QG-01 — Auditoria Integral da API das Questões Pro
**Data:** 2026-12-25
**Fontes Auditadas:** `https://www.apidasquestoes.com.br/documentacao`, `https://www.apidasquestoes.com.br/llms.txt`, `https://api.apidasquestoes.com.br/v3/api-docs` (OpenAPI 3.1.0).

## 1. Identificação Técnica Comprovada
- **URL Base v1 (PT-BR — adotada pela MOY):** `https://api.apidasquestoes.com.br/api/v1`
- **URL Base v2 (EN — compatível):** `https://api.apidasquestoes.com.br/api/v2`
- **Autenticação:** Header HTTP `X-Api-Key` exclusivamente no backend (sem header `Origin`, dispensando checagem CORS de domínio).
- **Endpoints Abertos (sem chave e sem consumo de cota de questões):**
  - `GET /bancas`, `GET /bancas/em-uso` (**473 bancas ativas / 155.916 questões** observadas em 2026-12-25)
  - `GET /materias` (**183 matérias**), `GET /materias?withTopics=true`, `GET /materias/{id}/topicos?formato=arvore`
  - `GET /instituicoes` (**4.015 instituições**), `GET /areas`, `GET /ambitos`, `GET /questoes/cargos`, `GET /carreiras`, `GET /escolaridades`, `GET /profissoes`
- **Endpoints Autenticados Principais (v1):**
  - `GET /questoes`: lista paginada (`page` 0-based, `size` padrão 20 / teto 25 reduzido silenciosamente), **sem gabarito** para chaves novas. Conta `1 requisição + N questões`.
  - `GET /questoes/{id}`: detalhe de uma questão sem gabarito. Conta `1 requisição + 1 questão`.
  - `GET /questoes/{id}/gabarito`: retorna `{ "id", "resposta", "anulada" }`. Conta **`1 requisição + 1 questão`** (404 se indisponível).
  - `GET /questoes/contagem`: retorna `{ "total", "agrupadoPor", "grupos": [...] }`. Conta **`1 requisição + 0 questões`**!
  - `POST /questoes/{id}/reportes`: reporta `malFormatada`, `anulada`, `descricao` (até 2.000 chars). Conta `1 requisição + 0 questões`.
- **Endpoints v2 adicionais:** `GET /api/v2/exams`, `GET /api/v2/exams/{id}/questions`.

## 2. Cabeçalhos Reais Observados em Chamada Autenticada (2026-12-25)
- `x-plano`: `TESTE` (período experimental inicial de 7 dias; transição automática prevista para `PRO` após os 7 dias)
- `x-quota-questoes-dia-limite`: `500`
- `x-quota-questoes-dia-restantes`: `481` (após testes reais)
- `x-quota-questoes-limite`: `5000`
- `x-quota-questoes-restantes`: `4981`
- `X-RateLimit-Limit` / `X-RateLimit-Remaining`: **não disponibilizados** pelo servidor durante o período `TESTE` (registrados honestamente como `null` / `nao_disponibilizada_pelo_fornecedor`).

## 3. Limitações Reais Registradas (Sem Presunção)
1. **Questões Autorais:** Não há endpoint REST `POST/PUT/DELETE` público no OpenAPI v1/v2 para cadastro/atualização/exclusão de questões próprias; o cadastro ocorre no **painel web do fornecedor** e a leitura ocorre via `origem=proprias`.
2. **Teto de página:** `size` máximo real é `25`.
3. **HTML sanitizado:** `enunciado`, `textoBase.texto`, `textoBase.fonte` e `options[].text` chegam em HTML (`p`, `blockquote`, `br`, `strong`, `em`, `u`, `img`).
4. **Rate limit de rajada:** `120 req/min` com `Retry-After` em HTTP `429`.
