# Plano de Implementação por Fases

Este documento define o roteiro sequencial de execução técnica para a construção da Plataforma de Estudos para Concursos Públicos, respeitando rigorosamente o isolamento com o ambiente de produção existente.

---

### FASE 0 — Diagnóstico, Arquitetura e Especificação (ATUAL)
- **Status**: Concluído / Em validação.
- **Entregáveis**:
  - Diagnóstico de recursos computacionais do host (CPU, RAM, Disco, GPU).
  - Análise aprofundada de riscos de concorrência com o Ollama da loja.
  - Especificação arquitetural de todos os 20 itens obrigatórios.
  - Definição de nomes de containers, volumes e redes com prefixo `concurso-`.
  - Estrutura de pastas, `.env.example`, `README.md` e documentações em `docs/`.

---

### FASE 1 — Fundação Técnica
- **Objetivo**: Inicialização do repositório, backend FastAPI, PostgreSQL, Redis e frontend Next.js.
- **Tarefas**:
  - Configuração do Docker Compose de desenvolvimento local.
  - Setup do backend FastAPI com arquitetura limpa (`app/api`, `app/core`, `app/models`, `app/schemas`, `app/services`).
  - Migrações iniciais do banco de dados relacional com Alembic (usuários, sessões, RBAC).
  - Setup do frontend Next.js 14 com Tailwind CSS, shadcn/ui e autenticação.
  - Testes unitários de autenticação e health checks automatizados.

---

### FASE 2 — Inteligência Artificial, Ingestão e RAG
- **Objetivo**: Criação da instância dedicada do Ollama, Qdrant e pipeline assíncrono de ingestão.
- **Tarefas**:
  - Subir `concurso-ollama` isolado com limites estritos de memória e CPU.
  - Baixar modelo LLM (`qwen2.5:7b-instruct-q4_K_M`) e modelo de embeddings (`bge-m3`).
  - Subir `concurso-qdrant` com coleção indexada para RAG.
  - Implementar pipeline de processamento de documentos (PDFs, DOCX, TXT) com extração de metadados e chunking semântico.
  - Busca híbrida (Dense Vector + BM25 Sparse) com Reciprocal Rank Fusion.
  - Testes de isolamento e validação de geração fundamentada com fontes.

---

### FASE 3 — Editais e Biblioteca Inteligente
- **Objetivo**: Módulo de interpretação estruturada de editais e retificações.
- **Tarefas**:
  - Parser de editais com extração de disciplinas, cargos, requisitos, datas e critérios de pontuação.
  - Sistema de versionamento de editais para comparar retificações (diff estruturado).
  - Interface da Biblioteca com upload de arquivos, status de processamento e visualizador de trechos.

---

### FASE 4 — Tutor IA e Resumos Pedagógicos
- **Objetivo**: Assistente educacional de conversação fundamentada e gerador de resumos.
- **Tarefas**:
  - Chat contextualizado do Tutor IA com modos (Iniciante, Intermediário, Avançado, Revisão de Véspera).
  - Gerador de resumos estruturados (tópicos, quadros comparativos, mapas conceituais) com exportação para PDF.
  - Sistema de proteção contra alucinações e prompt injection em documentos.

---

### FASE 5 — Questões, Quizzes e Simulados
- **Objetivo**: Motor completo de avaliação e calibração de questões.
- **Tarefas**:
  - Banco de questões com distinção explícita entre questões oficiais de bancas e questões geradas por IA.
  - Avaliação de respostas em 5 níveis de dificuldade com explicação dos distratores.
  - Módulo de Simulados completos com cronômetro, navegação e relatório estatístico de desempenho.

---

### FASE 6 — Aprendizagem Adaptativa e Repetição Espaçada
- **Objetivo**: Algoritmo FSRS de repetição espaçada e planejador dinâmico de cronograma.
- **Tarefas**:
  - Módulo de Flashcards com algoritmo FSRS / SM-2 (Esqueci, Difícil, Bom, Fácil).
  - Planejador de estudos com redistribuição automática de horas e cálculo de prioridade por peso no edital.
  - Dashboard analítico de desempenho por disciplina e identificação de tópicos fracos.

---

### FASE 7 — Model Context Protocol (MCP) e Agentes
- **Objetivo**: Servidor MCP interno para governança de ferramentas e especialização de agentes.
- **Tarefas**:
  - Servidor MCP privado com autenticação mútua e autorização por escopo de usuário.
  - Registro de ferramentas de consulta a materiais, planos, questões e progresso.
  - Orquestração de agentes especializados (Analisador de Editais, Professor Particular, Gerador de Questões, Auditor de Conteúdo).

---

### FASE 8 — Preparação para Produção e Hardening
- **Objetivo**: Validação final de segurança, estabilidade e resiliência.
- **Tarefas**:
  - Testes de carga e estresse controlados para validar que a loja não sofre lentidão.
  - Hardening de containers (usuários não-root, read-only root filesystems onde aplicável, drop capabilities).
  - Rotinas automatizadas de backup e teste de restore.
  - Documentação final de procedimentos operacionais.

---

### FASE 9 — Publicação em Produção (Sob Autorização Expressa)
- **Objetivo**: Roteamento seguro no Traefik para os domínios `olivio.com.br` e `api.olivio.com.br`.
- **Tarefas**:
  - Validação de certificados TLS.
  - Inspeção das rotas ativas do Traefik e inclusão cuidadosa das labels.
  - Teste de smoke test em produção e validação de continuidade da loja.
