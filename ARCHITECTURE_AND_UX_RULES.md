# OLIVIO AI — REGRAS PERMANENTES DE ARQUITETURA DOCUMENTAL (SSOT) E UI/UX

> Documento normativo permanente do repositório `concurso-ia`. Toda nova funcionalidade, ajuste de backend, agente de IA ou tela de frontend **DEVE** obedecer integralmente a estas diretrizes.

---

## 1. PILAR 1 — CONFIABILIDADE DOCUMENTAL (AUTONOMOUS EXAM INTELLIGENCE ENGINE)

### 1.1. Single Source of Truth (SSOT) Obrigatória
- Todos os módulos contextualizados (Painel, Concursos, Edital Verticalizado, Cronograma, Questões, Simulados, Caderno de Erros, Flashcards, Resumos, Mapas Mentais, Áudios, Tutor Virtual, Vade Mecum, Redação e Raio-X da Banca) **DEVEM** consumir a versão consolidada da SSOT (`backend/app/services/ssot_engine.py`, tabelas `exam_ssot_snapshots`, `exam_document_dependencies`, `exam_provenance_records`, `exam_research_runs`, `exam_conflicts`).
- Nenhum módulo pode reinterpretar autonomamente o edital para criar sua própria lista de cargos, disciplinas ou regras.

### 1.2. Evidence First & Zero Fabrication
- **Proibição absoluta de preenchimento genérico:** jamais inserir disciplinas padrão (*Língua Portuguesa, Direito Constitucional, Direito Administrativo, Matemática, Informática, Raciocínio Lógico, Ética*) ou cargos genéricos (*Cargo Geral*) quando não houver evidência textual explícita nos documentos oficiais do certame.
- Campos ausentes devem permanecer `null` ou `"não informado"` — nunca preenchidos por suposição do modelo (Gemini/Ollama/Groq) ou por regex de fallback.

### 1.3. Fail Closed (Camada Central de Autorização Funcional)
- Todos os endpoints de geração contextualizada (`study_plans.py`, `simulated_exams.py`, `questions.py`, etc.) devem chamar `enforce_module_readiness(db, exam_id, module_key)` antes de gerar ou liberar artefatos oficiais.
- Na ausência de conteúdo programático validado ou na presença de conflito documental aberto, a API **DEVE** responder `HTTP 422` com `code: "SYLLABUS_PENDING_VALIDATION"`, explicação amigável e pendências registradas.

### 1.4. Investigação Documental Autônoma e Segurança
- Todo upload de edital aciona `document_research_agent.py` para detectar dependências explícitas e implícitas (programas separados, anexos, retificações, publicações futuras) e investigar fontes oficiais.
- **Proteção obrigatória:** bloqueio estrito de SSRF (loopback, RFC1918, link-local, metadata, CGNAT/Tailscale), limite de URLs/downloads/bytes, verificação de pertinência (órgão + número/ano do edital) antes de incorporar qualquer PDF externo e proteção contra prompt injection (`wrap_untrusted_document_block`).

### 1.5. Separação de Conhecimento e Preservação
- **Camada A (Oficial):** documentos do edital, anexos e retificações validados.
- **Camada B (Histórico da Banca):** apenas provas e gabaritos oficiais reais — jamais usar questões artificiais como evidência estatística da banca.
- **Camada C (Pedagógica / Materiais Privados):** livros em PDF, apostilas e conteúdos gerados por IA. Materiais privados nunca contaminam a SSOT oficial nem são expostos a outros usuários.
- Remover um concurso da lista pessoal (`DELETE /api/v1/catalog/my-exams/{exam_id}`) remove apenas o vínculo individual e o cronograma pessoal, **preservando 100%** do certame, cargos e questões no catálogo central.

---

## 2. PILAR 2 — INTELIGÊNCIA PEDAGÓGICA E PILAR 3 — UI/UX

### 2.1. Arquitetura da Informação (6 Grandes Áreas)
Navegação principal organizada em: **Início**, **Meu Concurso**, **Estudar**, **Praticar**, **Revisar**, **Minha Evolução** (+ **Conta e Ajuda**). Todas as rotas legadas permanecem preservadas.

### 2.2. Contexto Global e Consistência
- `StudyProvider` (`frontend/src/contexts/study-context.tsx`) protege trocas de concurso com sequenciador de requisições (`reqSeqRef`) para impedir que respostas obsoletas sobrescrevam o concurso recém-selecionado.
- **Copiloto de Estudos (`Meu Orientador de Estudos`):** recomenda a próxima atividade com justificativa real (SSOT + tempo disponível `10–60 min` + revisões/erros reais).

### 2.3. Linguagem Clara e Acessibilidade (WCAG 2.2 AA)
- **Zero jargão técnico na área do aluno:** nunca expor `"Not authenticated"`, `RAG`, `SSOT`, `FSRS`, `BancaDNA`, `JSON`, `Pipeline`, `Hash` ou `Fila de Processamento IA` ao estudante. Padronizar **"Tutor Virtual"** (nunca misturar com "Professor Particular").
- **Alto contraste obrigatório:** todos os checkboxes, radios e switches usam contorno `#0B1B2B` (`2px solid`) globalmente no `globals.css`.

---

## 3. TESTES IMPEDITIVOS ANTES DE QUALQUER DEPLOY
1. Nenhum edital sem conteúdo programático pode receber disciplinas genéricas inventadas.
2. Chamada direta a `/study-plans/generate`, `/simulated-exams` ou `/questions/generate-batch` em edital sem programa validado deve retornar `HTTP 422 (SYLLABUS_PENDING_VALIDATION)`.
3. Tentativa de investigação em IP interno/loopback/Tailscale deve ser bloqueada (`blocked_ssrf`).
4. Documento de outro concurso no mesmo domínio oficial deve ser rejeitado por pertinência.
5. `Not authenticated` jamais deve ser exibido cru ao usuário.
