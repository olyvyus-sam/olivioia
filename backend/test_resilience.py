import asyncio
import httpx
import json
from app.core.database import AsyncSessionLocal
from app.core.security import create_access_token
from app.models.user import User
from sqlalchemy import select

async def main():
    async with AsyncSessionLocal() as session:
        res_user = await session.execute(select(User))
        user = res_user.scalars().first()
        token = create_access_token(user.id)
        
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}"
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            print("=== TESTE CASO 1: Com board_name (sem board_id) e sem exam_id ===")
            payload1 = {
                "board_name": "LEGALLE CONCURSOS",
                "discipline": "Conhecimentos Específicos: Professor de Sociologia",
                "topic": "Todo o Conteúdo da Disciplina",
                "difficulty_level": 3,
                "role_context": "Fundação Liberato — Professor de Sociologia"
            }
            r1 = await client.post("http://concurso-frontend:3000/api/v1/banca-dna/generate-question", json=payload1, headers=headers)
            print("Status 1:", r1.status_code)
            if r1.status_code == 200:
                print("Sucesso 1! Questão gerada:", r1.json().get("topic")[:60])
            else:
                print("Erro 1:", r1.text)

            print("\n=== TESTE CASO 2: Tópico real longo (>200 caracteres) ===")
            payload2 = {
                "board_id": "",
                "board_name": "LEGALLE CONCURSOS",
                "discipline": "Conhecimentos Específicos: Professor de Sociologia",
                "topic": "b. Elementos da prática pedagógica: planejamento de aula, currículo, regimento, metodologias de ensino, projetos, avaliação, técnicas didáticas. Recursos tecnológicos e educação. Metodologias ativas",
                "difficulty_level": 3,
                "role_context": "Fundação Liberato — Professor de Sociologia",
                "exam_id": None,
                "position_id": None
            }
            r2 = await client.post("http://concurso-frontend:3000/api/v1/banca-dna/generate-question", json=payload2, headers=headers)
            print("Status 2:", r2.status_code)
            if r2.status_code == 200:
                print("Sucesso 2! Questão com tópico longo gerada:", r2.json().get("topic")[:60])
            else:
                print("Erro 2:", r2.text)

if __name__ == "__main__":
    asyncio.run(main())
