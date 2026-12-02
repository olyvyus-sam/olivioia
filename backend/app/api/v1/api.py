from app.api.v1.endpoints import essays
from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth,
    catalog,
    documents,
    exams,
    health,
    questions,
    rag,
    simulated_exams,
    summaries,
    users,
    flashcards,
    study_plans,
    analytics,
    agents,
    subscriptions,
    board_intelligence,
    context,
    banca_dna,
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
api_router.include_router(simulated_exams.router, prefix="/simulated-exams", tags=["Simulados Cronometrados"])
api_router.include_router(flashcards.router, prefix="/flashcards", tags=["Flashcards & FSRS"])
api_router.include_router(study_plans.router, prefix="/study-plans", tags=["Cronograma & Aprendizagem Adaptativa"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Desempenho & Analytics"])
api_router.include_router(agents.router, prefix="/agents", tags=["Agentes Especializados & MCP"])
api_router.include_router(subscriptions.router, prefix="/subscriptions", tags=["Assinaturas, Trial & Controle de Acesso"])
api_router.include_router(board_intelligence.router, prefix="/bancas", tags=["Motor de Inteligência de Bancas Examinadoras"])
api_router.include_router(context.router, prefix="/context", tags=["Contexto de Preparação & Seleção de Cargo"])
api_router.include_router(banca_dna.router, prefix="/banca-dna", tags=["BancaDNA Engine 3.0"])
api_router.include_router(essays.router, prefix="/essays", tags=["Redação & Provas Discursivas"])
