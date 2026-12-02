import asyncio, json
from app.services.ollama_client import ollama_service

async def test_llm():
    system_prompt = (
        "Você é o Especialista em Provas de Concursos Públicos. "
        "Gere 2 questões inéditas de múltipla escolha com 5 alternativas (A a E) "
        "estritamente em formato JSON VÁLIDO. "
        "Formato: {\"questions\": [{\"statement\": \"...\", \"options\": [{\"letter\": \"A\", \"text\": \"...\"}, ...], \"correct_option\": \"C\", \"justification\": \"...\", \"source_reference\": \"...\"}]}"
    )
    user_prompt = (
        "Banca: LEGALLE CONCURSOS\n"
        "Disciplina: Noções de Informática\n"
        "Tópico: Conceitos de Computação em Nuvem (Cloud Computing: IaaS, PaaS, SaaS)\n"
        "Gere as 2 questões no padrão exigido."
    )
    resp = await ollama_service.generate_chat_response(
        user_prompt=user_prompt,
        system_prompt=system_prompt,
        temperature=0.2,
        format_json=True,
        timeout=30.0,
    )
    print("RESPOSTA DO LLM:")
    print(resp)

asyncio.run(test_llm())
