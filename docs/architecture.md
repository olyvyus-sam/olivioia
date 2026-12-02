# Arquitetura Geral da Plataforma

## 1. Visão Geral e Princípios Arquiteturais

A plataforma foi projetada como um sistema de **aprendizagem adaptativa** baseada em evidências, operando de forma desacoplada, resiliente e segura.

### Princípios Norteadores:
1. **Isolamento Absoluto**: Coexistência estrita e pacífica com aplicações pré-existentes no servidor (como o Ollama da loja).
2. **Fidelidade Pedagógica e Anti-Alucinação**: Todo conteúdo gerado deve ser ancorado em fontes documentais (Editais, Leis, Doutrinas, Manuais e Questões de Bancas reais).
3. **Design Orientado a Domínio (DDD)**: Divisão clara entre contextos de Ingestão, Avaliação, RAG/Busca, Identidade, Planejamento e Inteligência Artificial.
4. **Governança via Model Context Protocol (MCP)**: Agentes de IA acessam ferramentas e fontes de dados exclusivamente por meio de contratos formais tipados com autorização granular por usuário.

```mermaid
graph TD
    User([Estudante / Navegador]) -->|HTTPS olivio.com.br| Traefik[Traefik Reverse Proxy]
    
    subgraph "Isolamento concurso-network"
        Traefik -->|Roteamento /| Frontend[Next.js 14 App Router]
        Traefik -->|Roteamento /api| Backend[FastAPI Backend]
        
        Frontend -->|REST / SSE / WebSockets| Backend
        
        Backend -->|Autenticação & Estado| Postgres[(PostgreSQL 16\nconcurso-db)]
        Backend -->|Filas de Ingestão / Tarefas| Redis[(Redis 7\nconcurso-redis)]
        Backend -->|Ferramentas Tipadas| MCP[MCP Server\nconcurso-mcp]
        
        Worker[Workers Assíncronos\nconcurso-worker] -->|Consome Tarefas| Redis
        Worker -->|Persiste Chunks & Metadados| Postgres
        Worker -->|Indexa Vetores| Qdrant[(Qdrant Vector DB\nconcurso-qdrant)]
        Worker -->|Gera Embeddings| OllamaConcurso[Ollama Dedicado\nconcurso-ollama]
        
        Backend -->|Busca Híbrida / RAG| Qdrant
        Backend -->|Inferência LLM| OllamaConcurso
        MCP -->|Consulta Rastreada| Backend
    end
    
    subgraph "Ambiente da Loja (ISOLADO E INTOCÁVEL)"
        LojaOllama[Ollama Loja\nExistente]
        LojaApp[Aplicação da Loja]
    end
```

## 2. Componentes e Responsabilidades

- **Frontend (Next.js 14 App Router / TypeScript)**:
  - Renderização híbrida (SSR para landing e páginas públicas, SPA/Client Components para o ambiente interativo de estudos).
  - Gestão de estado reativo com TanStack Query.
  - Componentização modular via Tailwind CSS e shadcn/ui.
  - Interfaces adaptadas para desktop, tablet e smartphone com suporte a dark/light mode e acessibilidade (WCAG 2.1 AA).

- **Backend (FastAPI / Python 3.11+)**:
  - API assíncrona de alto desempenho.
  - Validação estrita de contratos via Pydantic v2.
  - ORM assíncrono via SQLAlchemy 2.0 e migrações versionadas com Alembic.
  - Sistema de permissão RBAC e proteção contra IDOR (Insecure Direct Object Reference) em todos os endpoints.

- **Camada de Dados & Vetores**:
  - **PostgreSQL 16**: Fonte única de verdade relacional (editais, planos de estudo, flashcards, histórico de questões, logs de auditoria).
  - **Qdrant**: Banco vetorial especializado para recuperação vetorial de chunks semânticos com suporte a filtros de metadados ricos (concurso_id, disciplina_id, banca_id, chunk_type).

- **Inferência & RAG Local**:
  - **Ollama Dedicado (`concurso-ollama`)**: Instância própria, sem acesso cruzado ao Ollama da loja.
  - **Model Context Protocol (MCP)**: Expõe APIs padronizadas para ferramentas de estudo aos agentes, mantendo isolamento de privilégios.
