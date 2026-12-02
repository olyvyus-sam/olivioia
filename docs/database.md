# Modelagem e Estrutura do Banco de Dados

## 1. Visão Geral das Entidades

O banco relacional (PostgreSQL 16) atua como fonte primária de verdade para todo o ciclo de vida do estudante, materiais, avaliações e editais.

### Módulos Principais:
1. **Identidade e Governança**:
   - `users`: Usuários da plataforma (estudantes, professores, administradores).
   - `roles` e `permissions`: Controle de acesso baseado em papéis (RBAC).
   - `sessions`: Controle de sessões e revogação de tokens JWT.
   - `user_preferences`: Configurações de tema, ritmo de estudos, notificações e acessibilidade.

2. **Concursos e Editais**:
   - `exams`: Concursos cadastrados (ex: "TJ-SP 2024", "Receita Federal 2025", "CNU").
   - `exam_boards`: Bancas examinadoras (Cebraspe, FGV, FCC, Vunesp, etc.).
   - `exam_positions`: Cargos vinculados a cada concurso (requisitos, vagas, remuneração).
   - `exam_notices`: Editais vinculados aos concursos.
   - `notice_versions`: Versionamento de editais para suporte completo a retificações e comparativos diff.
   - `disciplines`: Disciplinas (Direito Constitucional, Língua Portuguesa, Raciocínio Lógico, etc.).
   - `topics` e `subtopics`: Árvore hierárquica do conteúdo programático verticalizado.
   - `syllabus_items`: Mapeamento explícito entre seções do edital e assuntos.

3. **Biblioteca e Ingestão de Documentos**:
   - `documents`: Documentos ingeridos (PDFs, apostilas, leis secas, resumos, áudios transcritos).
   - `document_versions`: Controle de versão de arquivos reprocessados.
   - `document_processing_jobs`: Rastreamento de jobs assíncronos de ingestão (status: `pending`, `processing`, `completed`, `failed`).
   - `document_chunks_metadata`: Metadados detalhados de cada fragmento (id do Qdrant, página, capítulo, hash, disciplina_id, assunto_id).

4. **Aprendizagem Adaptativa & Avaliação**:
   - `study_plans`: Planos de estudo individuais com metas semanais e distribuição horária.
   - `study_plan_items`: Tarefas diárias programadas (teoria, revisão, questões).
   - `study_sessions`: Registro de sessões de estudo realizadas (tempo gasto, foco, anotações).
   - `questions`: Questões (oficiais de bancas ou geradas por IA com carimbo explícito `is_ai_generated: true/false`).
   - `question_options`: Alternativas das questões (A, B, C, D, E ou Certo/Errado).
   - `question_attempts`: Respostas do estudante com tempo de resposta, assertividade e justificativa.
   - `flashcards`: Cartões de repetição espaçada.
   - `flashcard_reviews`: Histórico de revisões baseadas no algoritmo FSRS/SM-2 (grau de retenção, intervalo, dificuldade).
   - `student_topic_mastery`: Grau de domínio calculado por estudante em cada assunto (0% a 100%).

5. **Inteligência Artificial & Auditoria**:
   - `ai_generations`: Registro de respostas, prompts e tokens gerados.
   - `rag_retrieval_logs`: Logs de chunks recuperados no RAG para permitir auditoria de citações.
   - `audit_logs`: Logs imutáveis de ações de segurança e administrativas.
