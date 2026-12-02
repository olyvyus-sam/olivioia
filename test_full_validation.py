import asyncio
import uuid
import httpx
import json
from app.core.database import AsyncSessionLocal
from app.core.security import create_access_token
from app.models.user import User
from app.models.exam import ExamBoard, ExamNotice, ExamPosition
from sqlalchemy import select

async def main():
    async with AsyncSessionLocal() as session:
        # Usuário
        res_user = await session.execute(select(User))
        user = res_user.scalars().first()
        token = create_access_token(user.id)
        print(f"Usuário: {user.email}")
        
        # Bancas
        res_boards = await session.execute(select(ExamBoard))
        boards = res_boards.scalars().all()
        board_map = {b.name.upper(): b for b in boards}

        legalle_board = None
        for name, b in board_map.items():
            if "LEGALLE" in name:
                legalle_board = b
                break
        
        fgv_board = None
        for name, b in board_map.items():
            if "FGV" in name:
                fgv_board = b
                break

        # Cargo e Concurso
        res_pos = await session.execute(select(ExamPosition).where(ExamPosition.title.ilike("%Sociologia%")))
        position = res_pos.scalars().first()

        res_notice = await session.execute(select(ExamNotice))
        notice = res_notice.scalars().first()

        exam_real_id = notice.exam_id if notice else None
        print(f"Cargo: {position.title} (ID: {position.id})")
        print(f"Exam ID real (tabela exams): {exam_real_id}")

        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}"
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            print("\n=======================================================")
            print("TESTE 1: LEGALLE CONCURSOS (4 OPÇÕES A-D, EDITAL REAL)")
            print("=======================================================")
            payload_legalle = {
                "board_id": str(legalle_board.id),
                "position_id": str(position.id),
                "exam_id": str(exam_real_id),
                "discipline": "Conhecimentos Específicos: Professor de Sociologia",
                "topic": "Todo o Conteúdo da Disciplina",
                "difficulty_level": 3,
                "role_context": "Fundação Liberato — Professor de Sociologia"
            }
            r1 = await client.post("http://localhost:8000/api/v1/banca-dna/generate-question", json=payload_legalle, headers=headers)
            print("Status Backend Legalle:", r1.status_code)
            if r1.status_code == 200:
                q1 = r1.json()
                print("\n[HEADER OFICIAL DA QUESTÃO]")
                print(json.dumps(q1.get("header", {}), ensure_ascii=False, indent=2))
                print(f"\n[ENUNCIADO]\n{q1.get('statement')}")
                print(f"\n[OPÇÕES ({len(q1.get('options', []))} alternativas)]:")
                for opt in q1.get("options", []):
                    print(f"  ({opt.get('key')}) {opt.get('text')}")
                print(f"\n[GABARITO OFICIAL]: {q1.get('correct_option')}")
                print(f"[DIFICULDADE]: {q1.get('difficulty')} | [BLOOM]: {q1.get('cognitive_level')}")
                print(f"[BANCA FIDELITY SCORE]: {q1.get('banca_fidelity_score')}%")
                print(f"\n[GABARITO COMENTADO & FUNDAMENTAÇÃO]:\n{q1.get('explanation')}")
            else:
                print("Erro:", r1.text)

            print("\n=======================================================")
            print("TESTE 2: FGV (5 OPÇÕES A-E, ESTUDO DE CASO CONCEITUAL)")
            print("=======================================================")
            payload_fgv = {
                "board_id": str(fgv_board.id),
                "position_id": str(position.id),
                "exam_id": str(exam_real_id),
                "discipline": "Conhecimentos Específicos: Professor de Sociologia",
                "topic": "Todo o Conteúdo da Disciplina",
                "difficulty_level": 4,
                "role_context": "Fundação Liberato — Professor de Sociologia"
            }
            r2 = await client.post("http://localhost:8000/api/v1/banca-dna/generate-question", json=payload_fgv, headers=headers)
            print("Status Backend FGV:", r2.status_code)
            if r2.status_code == 200:
                q2 = r2.json()
                print("\n[HEADER OFICIAL DA QUESTÃO]")
                print(json.dumps(q2.get("header", {}), ensure_ascii=False, indent=2))
                print(f"\n[ENUNCIADO]\n{q2.get('statement')}")
                print(f"\n[OPÇÕES ({len(q2.get('options', []))} alternativas)]:")
                for opt in q2.get("options", []):
                    print(f"  ({opt.get('key')}) {opt.get('text')}")
                print(f"\n[GABARITO OFICIAL]: {q2.get('correct_option')}")
                print(f"[DIFICULDADE]: {q2.get('difficulty')} | [BLOOM]: {q2.get('cognitive_level')}")
                print(f"[BANCA FIDELITY SCORE]: {q2.get('banca_fidelity_score')}%")
                print(f"\n[GABARITO COMENTADO & FUNDAMENTAÇÃO]:\n{q2.get('explanation')}")
            else:
                print("Erro:", r2.text)

            print("\n=======================================================")
            print("TESTE 3: VIA PROXY DO FRONTEND (NEXT.JS PORTA 3000)")
            print("=======================================================")
            try:
                r3 = await client.post("http://concurso-frontend:3000/api/v1/banca-dna/generate-question", json=payload_legalle, headers=headers)
                print("Status Frontend Proxy:", r3.status_code)
                if r3.status_code == 200:
                    q3 = r3.json()
                    print("SUCCESS: Frontend Proxy retornou 200 OK!")
                    print(f"Questão recebida pelo Frontend: Banca={q3.get('header', {}).get('banca')} | Total Opções={len(q3.get('options', []))}")
            except Exception as e:
                print("Proxy exception:", e)

if __name__ == "__main__":
    asyncio.run(main())
