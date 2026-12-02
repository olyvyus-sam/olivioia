# Estratégia de Testes e Garantia de Qualidade

## 1. Pirâmide de Testes

A plataforma adota uma abordagem rigorosa de testes automatizados com cobertura mínima de 80% nos serviços críticos de negócio e 100% de cobertura nos testes de isolamento de infraestrutura.

### Níveis de Teste:
1. **Testes Unitários (Backend)**:
   - Framework: `pytest`, `pytest-asyncio`.
   - Escopo: Validação de schemas Pydantic, cálculo do algoritmo FSRS de repetição espaçada, chunking de textos, sanitização de inputs, gerador de prompts e formatadores.
2. **Testes de Integração (Backend & Banco & RAG)**:
   - Escopo: Operações no PostgreSQL assíncrono via containers de teste isolados, inserção e consulta vetorial no Qdrant, endpoints da API FastAPI, filas no Redis.
3. **Testes de Isolamento de Infraestrutura (CRÍTICO)**:
   - Testes que comprovam que a subida de containers do projeto `concurso-*` não altera, não compartilha portas e não interfere nos containers do Ollama existente da loja.
4. **Testes Frontend (React / Next.js)**:
   - Framework: `vitest` e `@testing-library/react`.
   - Escopo: Renderização de componentes de formulário, quiz interativo, cronômetro de simulados, visualização de flashcards e acessibilidade com `axe-core`.
5. **Testes End-to-End (E2E)**:
   - Framework: `playwright`.
   - Escopo: Fluxo completo do estudante (cadastro -> upload de material -> pergunta no chat do tutor -> resolução de quiz com feedback -> revisão de flashcard).
