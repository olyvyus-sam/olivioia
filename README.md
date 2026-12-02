# Plataforma Inteligente de Estudos para Concursos Públicos

Plataforma adaptativa e inteligente voltada à preparação de alto rendimento para concursos públicos brasileiros (municipais, estaduais, federais, carreiras jurídicas, fiscais, policiais, administrativas e educacionais).

## Stack Tecnológica

- **Frontend**: Next.js 14+ (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Recharts.
- **Backend API**: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0 (Async), Alembic.
- **Workers & Filas**: Celery / ARQ com Redis.
- **Armazenamento Relacional**: PostgreSQL 16+ com isolamento estrito.
- **Armazenamento Vetorial**: Qdrant Vector Database.
- **LLM & Embeddings Locais**: Ollama dedicado (`concurso-ollama`) com modelos otimizados para português (`qwen2.5:7b-instruct-q4_K_M` ou `pt-br` quantizado) e embeddings multilíngues (`bge-m3` ou `nomic-embed-text`).
- **Orquestração & Ferramentas**: Model Context Protocol (MCP) Server privado com LangGraph / pipeline de agentes.
- **Infraestrutura**: Docker Compose / Docker Swarm isolado com Traefik, prefixos `concurso-*` e zero interferência em serviços existentes.

## Documentação Técnica (Fase 0)

1. [Arquitetura Geral](docs/architecture.md)
2. [Infraestrutura e Isolamento Docker](docs/infrastructure.md)
3. [Segurança e LGPD](docs/security.md)
4. [Modelagem de Dados](docs/database.md)
5. [Motor RAG & Embeddings](docs/rag.md)
6. [Model Context Protocol (MCP)](docs/mcp.md)
7. [Agentes Especializados](docs/agents.md)
8. [Pipeline de Ingestão](docs/ingestion.md)
9. [Diretrizes Pedagógicas](docs/pedagogy.md)
10. [Implantação e Infraestrutura](docs/deployment.md)
11. [Backup e Recuperação](docs/backup-restore.md)
12. [Plano de Rollback](docs/rollback.md)
13. [Estratégia de Testes](docs/testing.md)
14. [Plano de Implementação por Fases](docs/implementation-plan.md)
