# Model Context Protocol (MCP) Server

## 1. Arquitetura do Servidor MCP Privado

O servidor MCP privado (`concurso-mcp`) padroniza o acesso a dados e ações operacionais para os agentes de IA, funcionando sob o princípio do menor privilégio.

### Características Mandatórias:
- **Rede Fechada**: Comunicação exclusiva via rede interna `concurso-network`. Nenhuma porta pública aberta.
- **Validação de Token e Contexto do Usuário**: Toda requisição carrega cabeçalhos de contexto criptografados com o `user_id` e permissões ativas.
- **Isolamento de Tenant/Estudante**: Nenhuma ferramenta permite consultar dados de outro estudante (`tenant isolation`).
- **Sem Comandos do Host**: O servidor MCP não possui ferramentas que executem bash, docker ou manipulação de arquivos do sistema operacional.

## 2. Catálogo Inicial de Ferramentas MCP

| Nome da Ferramenta | Parâmetros de Entrada | Descrição |
| :--- | :--- | :--- |
| `search_study_materials` | `query: str, discipline_id: Optional[UUID], limit: int` | Executa busca RAG híbrida nos materiais autorizados do estudante. |
| `get_document_excerpt` | `document_id: UUID, page_number: int` | Retorna o texto e metadados de uma página específica de um documento. |
| `analyze_exam_notice` | `notice_version_id: UUID` | Extrai e formata os dados estruturados de um edital ou retificação. |
| `get_exam_syllabus` | `exam_id: UUID, position_id: UUID` | Recupera a árvore do conteúdo programático verticalizado. |
| `generate_study_plan` | `exam_id: UUID, hours_per_day: float, target_date: str` | Gera a distribuição semanal de tópicos de estudo. |
| `get_due_flashcards` | `discipline_id: Optional[UUID], limit: int` | Retorna os flashcards agendados para revisão com base no FSRS. |
| `record_study_session` | `plan_item_id: UUID, duration_minutes: int, notes: str` | Registra a conclusão de uma sessão de estudo. |
| `get_student_progress` | `exam_id: UUID` | Retorna estatísticas de acertos, domínio de tópicos e horas estudadas. |
| `get_weak_topics` | `exam_id: UUID, threshold: float` | Identifica tópicos com índice de acerto inferior à meta do aluno. |
| `schedule_revision` | `topic_id: UUID, urgency: str` | Insere um lembrete ou flashcard prioritário no cronograma do aluno. |
