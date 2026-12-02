import asyncio
from app.services.ollama_client import ollama_client

async def test():
    reply = await ollama_client.generate_chat_response(
        user_prompt="Escreva em uma linha quem foi Émile Durkheim na Sociologia.",
        system_prompt="Você é um assistente de estudos para concursos públicos."
    )
    print("OLLAMA / GEMINI REPLY:", reply)

asyncio.run(test())
