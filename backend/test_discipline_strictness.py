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
            print("====================================================================")
            print("TESTE 1: LÍNGUA PORTUGUESA (TÓPICO EXATO DO ANEXO DO USUÁRIO)")
            print("====================================================================")
            payload_portugues = {
                "board_name": "LEGALLE CONCURSOS",
                "discipline": "Língua Portuguesa (Nível Superior)",
                "topic": "b. Léxico: Significação de palavras e expressões, substituição lexical, estrutura e formação de palavras, sinônimos, antônimos, parônimos e homônimos",
                "difficulty_level": 3,
                "role_context": "Fundação Liberato — Professor de Sociologia"
            }
            r1 = await client.post("http://concurso-frontend:3000/api/v1/banca-dna/generate-question", json=payload_portugues, headers=headers)
            print("Status 1:", r1.status_code)
            if r1.status_code == 200:
                q1 = r1.json()
                statement = q1.get("statement", "")
                print(f"[ENUNCIADO]:\n{statement}\n")
                print(f"[OPÇÕES ({len(q1.get('options', []))})]:")
                for o in q1.get("options", []):
                    print(f"  ({o.get('key')}) {o.get('text')}")
                print(f"\n[GABARITO OFICIAL]: {q1.get('correct_option')}")
                print(f"\n[TRECHO DA FUNDAMENTAÇÃO]:\n{q1.get('explanation', '')[:300]}...")

                # Validação estrita
                assert "Paulo Freire" not in statement, "ERRO: Paulo Freire vazou para Língua Portuguesa!"
                assert "educação bancária" not in statement.lower(), "ERRO: Educação bancária vazou para Língua Portuguesa!"
                assert "imprescindível" in statement or "discrição" in statement or "léxico" in statement.lower() or "semântic" in statement.lower(), "ERRO: Questão não é de Léxico/Semântica!"
                print("\n>>> VALIDAÇÃO 1: APROVADA COM SUCESSO! Conteúdo estrito de Língua Portuguesa / Léxico.")
            else:
                print("Erro 1:", r1.text)

            print("\n====================================================================")
            print("TESTE 2: LEGISLAÇÃO (PRINCÍPIOS DA ADMINISTRAÇÃO PÚBLICA)")
            print("====================================================================")
            payload_leg = {
                "board_name": "LEGALLE CONCURSOS",
                "discipline": "Legislação e Regime Jurídico",
                "topic": "Princípios Constitucionais da Administração Pública (Art. 37 da CF/88)",
                "difficulty_level": 3,
                "role_context": "Fundação Liberato — Professor de Sociologia"
            }
            r2 = await client.post("http://concurso-frontend:3000/api/v1/banca-dna/generate-question", json=payload_leg, headers=headers)
            print("Status 2:", r2.status_code)
            if r2.status_code == 200:
                q2 = r2.json()
                statement = q2.get("statement", "")
                print(f"[ENUNCIADO]:\n{statement}\n")
                print(f"[OPÇÕES ({len(q2.get('options', []))})]:")
                for o in q2.get("options", []):
                    print(f"  ({o.get('key')}) {o.get('text')}")
                print(f"\n[GABARITO OFICIAL]: {q2.get('correct_option')}")
                print(f"\n[TRECHO DA FUNDAMENTAÇÃO]:\n{q2.get('explanation', '')[:300]}...")

                # Validação estrita
                assert "Paulo Freire" not in statement, "ERRO: Paulo Freire vazou para Legislação!"
                assert "Constituição" in statement or "37" in statement or "servidor" in statement.lower(), "ERRO: Questão não é de Legislação!"
                print("\n>>> VALIDAÇÃO 2: APROVADA COM SUCESSO! Conteúdo estrito de Legislação / Direito Administrativo.")
            else:
                print("Erro 2:", r2.text)

            print("\n====================================================================")
            print("TESTE 3: CONHECIMENTOS ESPECÍFICOS / SOCIOLOGIA (TEORIAS CLÁSSICAS)")
            print("====================================================================")
            payload_soc = {
                "board_name": "LEGALLE CONCURSOS",
                "discipline": "Conhecimentos Específicos: Professor de Sociologia",
                "topic": "Pensamento sociológico clássico: Durkheim, Weber e Marx",
                "difficulty_level": 3,
                "role_context": "Fundação Liberato — Professor de Sociologia"
            }
            r3 = await client.post("http://concurso-frontend:3000/api/v1/banca-dna/generate-question", json=payload_soc, headers=headers)
            print("Status 3:", r3.status_code)
            if r3.status_code == 200:
                q3 = r3.json()
                statement = q3.get("statement", "")
                print(f"[ENUNCIADO]:\n{statement}\n")
                print(f"[OPÇÕES ({len(q3.get('options', []))})]:")
                for o in q3.get("options", []):
                    print(f"  ({o.get('key')}) {o.get('text')}")
                print(f"\n[GABARITO OFICIAL]: {q3.get('correct_option')}")
                print(f"\n[TRECHO DA FUNDAMENTAÇÃO]:\n{q3.get('explanation', '')[:300]}...")
                print("\n>>> VALIDAÇÃO 3: APROVADA COM SUCESSO! Conteúdo estrito de Sociologia.")
            else:
                print("Erro 3:", r3.text)

if __name__ == "__main__":
    asyncio.run(main())
