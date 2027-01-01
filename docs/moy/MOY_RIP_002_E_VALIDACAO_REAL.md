# MOY-RIP-002-E — Validação real de APIs e inteligências artificiais

Data: 2027-01-01
Ambiente: staging isolado na `misscat` (container descartável na rede
`moy-ai-shared-net`, PostgreSQL 16 descartável em tmpfs, sem acesso ao banco de
produção e sem persistência de dados). Credenciais lidas exclusivamente dos
arquivos de ambiente de staging e do gateway LiteLLM já configurado; nenhum
segredo foi impresso, versionado ou incluído nas evidências.

Artefatos sanitizados:
- `docs/moy/evidence/stage_e_probe_sanitized.json`
- `docs/moy/evidence/stage_e_retry_sanitized.json`
- `docs/moy/evidence/stage_e_db_sanitized.json`
- `docs/moy/evidence/stage_e_study_sanitized.json`

## 1. Integrações verificadas (chamadas reais)

| Integração | Disponibilidade / autenticação | Chamada real | Estrutura / qualidade | Latência observada | Situação |
|---|---|---|---|---|---|
| Ollama runtime | `GET /api/tags` OK; modelos `bge-m3:latest`, `qwen2.5:1.5b`, `qwen2.5:7b-instruct-q4_K_M` | Sim | Runtime saudável | 20–48 ms | Verificado |
| BGE-M3 embeddings | OK | Sim | Vetor de 1024 dimensões | ~1,7 s | Verificado |
| Qwen local (`qwen2.5:1.5b`) | OK | Sim | JSON válido em chamada sintética; latência alta em CPU compartilhada | 11–37 s | Verificado com ressalva de latência |
| Google Gemini (`gemini-flash-lite-latest`) | OK | Sim | JSON válido; resposta consistente | 0,8–3,3 s | Verificado |
| Groq gratuito via LiteLLM (`olivio-groq`) | OK | Sim | JSON válido | ~0,6 s | Verificado (não é Grok/xAI) |
| LiteLLM gateway | OK; modelos `olivio-cerebras`, `olivio-fast`, `olivio-groq`, `olivio-local-7b` | Sim | Lista real + chat `olivio-local-7b` após aquecimento | 20 ms (lista), 3,5–9,2 s (chat) | Verificado |
| NVIDIA Nemotron 3.5 Lightning 30B-A3B | OK (chave válida) | Sim | Resposta real; em `max_tokens` baixo retorna cadeia de raciocínio antes do JSON final (limitação de qualidade/uso) | 3,7–9,7 s | Verificado com ressalva |
| NVIDIA Nemotron 3.5 Parse | Chave presente, porém **desativado em staging** (`NVIDIA_PARSE_STAGING_ENABLED=false`) | Sim, em container isolado com flag ligada | **Timeout** em 3 tentativas (25 s, 30 s, 40 s, 120 s); nenhuma página processada | timeout | **Bloqueado por indisponibilidade/timeout** |
| API das Questões (Pro) | OK; autenticação real validada | Sim | `health_check` 0 questões; busca real retornou 2 questões de 12.191 (ano 2025), com opções, banca, ano, disciplina e `validation_status=valid`; cache técnico 30d persistido com `license_allows_commercial=true` | 0,2–0,4 s | Verificado |

Observação de integração: a primeira chamada ao modelo local `qwen2.5:7b-instruct-q4_K_M`
via LiteLLM expirou por carregamento a frio (limite de 80 s do gateway); após
aquecimento, respondeu em ~3,5–9,2 s. O modelo ativo de chat em staging é
`qwen2.5:1.5b`.

## 2. Isolamento, proveniência e consumo

Execução `stage_e_db_sanitized.json` (PostgreSQL descartável, 9/9 verificações):
- isolamento de documentos internos entre dois usuários: OK (A vê apenas o
  próprio documento; B não vê material de A);
- isolamento de questões internas: OK (pública visível a ambos; privada de A
  visível apenas a A);
- `collect_study_evidence` preservou proveniência completa
  (`source_type`, `source_id`, `validation_status`) em 3 evidências;
- nenhum trecho privado do usuário B apareceu para A e vice-versa;
- composição RIP de questão interna autorizada: origem
  `questao_acervo_autorizado` com proveniência;
- nível 5 real: questão inédita gerada pelo Gemini (`gemini-flash-lite-latest`)
  a partir de evidência sintética, com 5 alternativas, gabarito, validação e
  origem `questao_inedita_ia` (49,7 s);
- roteamento de privacidade: material marcado como privado
  (`public_source_only=False`) foi enviado **apenas** ao runtime local
  `qwen_local`, sem tentativa de Gemini/Groq/NVIDIA (verificação OK);
- falhas reais: timeout tratado sem crash, provedor local indisponível fez
  fallback real para Gemini, provedor desconhecido fez fallback real para o
  Qwen local, e o gate de privacidade do NVIDIA Parse bloqueou material privado
  (verificação OK).

Consumo mensurável da etapa E:
- API das Questões: **4 requisições e 6 questões** consumidas (1 `health_check`
  + 3 buscas reais, incluindo uma repetição de validação; 2 questões por busca).
  Duas linhas de cache licenciado de 30 dias foram persistidas.
- Gemini: **4 chamadas** reais confirmadas nas evidências retidas (2 no probe,
  1 no fallback real, 1 na geração de questão nível 5).
- Groq via LiteLLM: **1 chamada**.
- NVIDIA Lightning: **1 chamada**.
- NVIDIA Parse: **3 tentativas** com timeout (sem conteúdo retornado).
- Ollama/Qwen/BGE-M3 e LiteLLM local: chamadas locais, sem custo externo.

## 3. Limitações e achados

1. **NVIDIA Parse indisponível na homologação**: timeouts sucessivos (até 120 s).
   Permanece desativado em staging (`NVIDIA_PARSE_STAGING_ENABLED=false`), como
   já previsto. Não bloqueia o fluxo pedagógico principal.
2. **`generate_study_content` do orquestrador RIP**: chamada real com evidência
   pública roteou para o runtime local e excedeu o timeout de 45 s
   (`AI_PROVIDER_UNAVAILABLE`, tratamento gracioso). O helper não é chamado
   atualmente pelo Guia de Estudo (que usa `ollama_service` com rota cloud/LiteLLM).
3. **Cache de busca sequencial da API das Questões**: o coalescedor evita
   chamadas duplicadas apenas concorrentes; consultas idênticas sequenciais
   voltam a consultar a API (documentado; o cache de 30 dias é usado para o
   espelho licenciado e gabarito).
4. **Latência do Qwen 1.5b em CPU**: respostas curtas levam 11–37 s; qualquer
   uso interativo local deve considerar timeout/rota.
5. **NVIDIA Lightning com `max_tokens` baixo**: tende a devolver raciocínio antes
   do JSON; integrações devem usar limite suficiente e parsing tolerante.

## 4. Critérios de aceitação E

| Critério | Status | Evidência |
|---|---|---|
| Integrações reais verificadas | ATENDIDO (Parse bloqueado por timeout) | `stage_e_probe_sanitized.json`, `stage_e_retry_sanitized.json` |
| Proveniência preservada | ATENDIDO | `stage_e_db_sanitized.json` |
| Isolamento pedagógico comprovado | ATENDIDO | checks de isolamento e roteamento privado |
| Tratamento adequado de falhas | ATENDIDO | timeout, fallback real e gate de privacidade |
| Consumo documentado | ATENDIDO | seção 2 |
| Nenhuma exposição de credenciais | ATENDIDO | varredura automática dos JSONs: 0 segredos |
| Nenhuma regressão | ATENDIDO | suítes executadas na etapa F/H |

Parecer parcial E: **ATENDIDO com ressalvas operacionais documentadas**
(NVIDIA Parse indisponível e latência do Qwen local).
