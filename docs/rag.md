# Motor RAG e Estratégia de Embeddings

## 1. Visão do Pipeline RAG

O sistema RAG foi projetado para eliminar alucinações em temas normativos e jurídicos, garantindo respostas fundamentadas e com citações exatas de páginas e artigos.

```mermaid
sequenceDiagram
    autonumber
    actor Aluno as Estudante
    participant API as FastAPI Backend
    participant Qdrant as Qdrant Vector DB
    participant Postgres as PostgreSQL (Metadados)
    participant Ollama as Ollama Dedicado (LLM)

    Aluno->>API: Pergunta: "Qual a diferença entre ato nulo e anulável segundo a Lei 9.784/99?"
    API->>API: 1. Extrai filtros contextuais (Concurso, Disciplina: Direito Adm, Assunto: Atos)
    API->>Ollama: 2. Gera embedding denso da query (bge-m3)
    API->>Qdrant: 3. Busca Vetorial filtrada (concurso_id, disciplina_id, permission_scope)
    API->>Postgres: 4. Busca Lexical (Full-Text Search BM25 em document_chunks_metadata)
    API->>API: 5. Reciprocal Rank Fusion (RRF) combinando Dense + Sparse
    API->>API: 6. Filtro de Threshold e Reranking de relevância
    API->>API: 7. Montagem do Contexto Controlado com Delimitadores de Segurança Anti-Injection
    API->>Ollama: 8. Prompt Estruturado para o Agente Professor Particular
    Ollama-->>API: 9. Resposta fundamentada com tags de citação [Doc: Página]
    API->>API: 10. Validação de citações contra os chunks recuperados
    API-->>Aluno: 11. Resposta final com links para visualização dos trechos originais
```

## 2. Modelos Recomendados

### Modelo de Embeddings:
- **`bge-m3`** (BAAI/bge-m3):
  - Suporte multilíngue excepcional (incluindo PT-BR).
  - Capacidade híbrida nativa: dense embeddings (1024 dimensões) + sparse representations (pesos lexicais).
  - Contexto de até 8192 tokens por chunk, ideal para legislação extensa e editais complexos.

### Modelo de Linguagem (LLM):
- **`qwen2.5:7b-instruct-q4_K_M`**:
  - Excelente desempenho em benchmarks de língua portuguesa, raciocínio lógico e aderência a instruções estruturadas em JSON.
  - Baixo consumo de RAM (~4.5 GB em quantização Q4_K_M), permitindo coexistência segura mesmo em servidores com recursos moderados.
  - Janela de contexto configurada para 8k tokens no Ollama (`num_ctx: 8192`).
