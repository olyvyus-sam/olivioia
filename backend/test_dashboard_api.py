"""
Testa o endpoint dashboard-stats diretamente usando o banco de dados
para gerar um token de autenticação temporário.
"""
import asyncio
import sys
import os
import json

sys.path.insert(0, '/app')

async def main():
    from app.db.session import AsyncSessionLocal
    from app.models.user import User
    from sqlalchemy import select
    from app.core.security import create_access_token
    import httpx

    async with AsyncSessionLocal() as db:
        # Pegar o primeiro usuário ativo
        result = await db.execute(
            select(User).where(User.is_active == True).limit(1)
        )
        user = result.scalar_one_or_none()
        if not user:
            print("Nenhum usuário ativo encontrado")
            return

        print(f"Usuário: {user.email} (id: {user.id})")

        # Gerar token
        token = create_access_token(data={"sub": str(user.id)})
        print(f"Token gerado: {token[:40]}...")

        # Chamar o endpoint
        exam_id = "41a61fc9-49df-43be-9bd3-8efb0d64cd82"
        url = f"http://localhost:8000/api/v1/catalog/dashboard-stats?exam_id={exam_id}"

        async with httpx.AsyncClient() as client:
            resp = await client.get(url, headers={"Authorization": f"Bearer {token}"})
            print(f"Status: {resp.status_code}")
            if resp.status_code == 200:
                data = resp.json()
                discs = data.get("disciplines", [])
                print(f"\n=== DISCIPLINES ({len(discs)}) ===")
                for d in discs:
                    print(f"\n  {d['name']}")
                    print(f"    weight={d.get('weight')} is_priority={d.get('is_priority')}")
                    print(f"    attempts={d.get('attempts_count')} questions={d.get('questions_count')}")
                    print(f"    accuracy={d.get('accuracy_percent')}%")
                    topics = d.get('topics', [])
                    print(f"    topics({len(topics)}): {[t['title'][:20] for t in topics[:3]]}")

                rec = data.get("next_recommendation")
                print(f"\n=== NEXT_RECOMMENDATION ===")
                print(json.dumps(rec, ensure_ascii=False, indent=2))
            else:
                print(f"Erro: {resp.text[:500]}")

asyncio.run(main())
