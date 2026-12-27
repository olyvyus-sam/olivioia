from fastapi import APIRouter, Depends
from app.api.deps import require_active_access
from app.api.v1.endpoints import (
    admin_console,
    admin_essential,
    agents,
    ai_ops,
    analytics,
    audio_summary,
    auth,
    banca_dna,
    board_intelligence,
    catalog,
    context,
    contracts,
    documents,
    error_notebook,
    essays,
    exams,
    flashcards,
    health,
    intelligence_engine,
    journey,
    lei_seca,
    moy_mcp,
    my_usage,
    privacy,
    question_gateway,
    questions,
    rag,
    simulated_exams,
    ssot,
    study_plans,
    study_sessions,
    subscriptions,
    summaries,
    users,
    verticalized_edital,
)

api_router = APIRouter()

api_router.include_router(health.router, prefix="/health", tags=["Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Autenticação"])
api_router.include_router(users.router, prefix="/users", tags=["Usuários"])
api_router.include_router(exams.router, prefix="/exams", tags=["Concursos & Editais"])
api_router.include_router(catalog.router, prefix="/catalog", tags=["Catálogo Centralizado, Fila IA & Duplicidades"])
api_router.include_router(documents.router, prefix="/documents", tags=["Biblioteca & Ingestão"])
api_router.include_router(rag.router, prefix="/rag", tags=["Motor RAG & Tutor IA"])
api_router.include_router(summaries.router, prefix="/summaries", tags=["Resumos Pedagógicos"])
api_router.include_router(questions.router, prefix="/questions", tags=["Banco de Questões"])
api_router.include_router(error_notebook.router, prefix="/error-notebook", tags=["Caderno de Erros Automático"], dependencies=[Depends(require_active_access)])
api_router.include_router(simulated_exams.router, prefix="/simulated-exams", tags=["Simulados Cronometrados"], dependencies=[Depends(require_active_access)])
api_router.include_router(flashcards.router, prefix="/flashcards", tags=["Flashcards & FSRS"])
api_router.include_router(lei_seca.router, prefix="/lei-seca", tags=["Vade Mecum Interativo"], dependencies=[Depends(require_active_access)])
api_router.include_router(study_plans.router, prefix="/study-plans", tags=["Cronograma & Aprendizagem Adaptativa"], dependencies=[Depends(require_active_access)])
api_router.include_router(study_sessions.router, prefix="/study-sessions", tags=["Sessões de Estudo & Revisões Espaçadas"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Desempenho, Ranking & Feedback"])
api_router.include_router(agents.router, prefix="/agents", tags=["Agentes Especializados & MCP"])
api_router.include_router(subscriptions.router, prefix="/subscriptions", tags=["Assinaturas, Trial & Controle de Acesso"])
api_router.include_router(my_usage.router, prefix="/subscriptions", tags=["Consumo Transparente de IA"])
api_router.include_router(board_intelligence.router, prefix="/bancas", tags=["Motor de Inteligência de Bancas Examinadoras"], dependencies=[Depends(require_active_access)])
api_router.include_router(context.router, prefix="/context", tags=["Contexto de Preparação & Seleção de Cargo"])
api_router.include_router(banca_dna.router, prefix="/banca-dna", tags=["BancaDNA Engine 3.0"], dependencies=[Depends(require_active_access)])
api_router.include_router(essays.router, prefix="/essays", tags=["Redação & Provas Discursivas"])

api_router.include_router(verticalized_edital.router, prefix="/study-plans", tags=["Edital Verticalizado Vivo"], dependencies=[Depends(require_active_access)])

api_router.include_router(lei_seca.router, prefix="/vade-mecum", tags=["Vade Mecum Interativo"], dependencies=[Depends(require_active_access)])
api_router.include_router(privacy.router, prefix="/privacy", tags=["Privacidade, LGPD & Conformidade"])
api_router.include_router(contracts.router, prefix="/contracts", tags=["Contratação Eletrônica & Contratos"])
api_router.include_router(journey.router, prefix="/journey", tags=["Jornada Inteligente & DNA do Concurso"])
api_router.include_router(ai_ops.router, prefix="/ai-ops", tags=["Central de IA & Roteamento"])
api_router.include_router(admin_console.router, prefix="/admin", tags=["Console Gerencial Administrativo"])
api_router.include_router(admin_essential.router, prefix="/admin/essential", tags=["MOY Control Center — Gestão Essencial"])

api_router.include_router(audio_summary.router, prefix="/audio", tags=["Áudio-Resumo Neural PT-BR"], dependencies=[Depends(require_active_access)])

api_router.include_router(ssot.router, prefix="/ssot", tags=["SSOT, Investigação Autônoma & Copiloto"])

api_router.include_router(intelligence_engine.router, prefix="/intelligence", tags=["MOY Intelligence Engine — Raio-X da Banca"])

api_router.include_router(question_gateway.router, prefix="/question-gateway", tags=["MOY Question Gateway — Provedores & Acervo Híbrido"])

api_router.include_router(moy_mcp.router, prefix="/moy-mcp", tags=["MOY MCP Intelligence Gateway — Descoberta & Provedores"])
