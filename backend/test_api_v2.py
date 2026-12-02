import asyncio, os, json
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text
import httpx
import jwt
from datetime import datetime, timedelta, timezone

DATABASE_URL = os.environ.get("DATABASE_URL", "").replace("postgresql://", "postgresql+asyncpg://")
SECRET_KEY = os.environ.get("SECRET_KEY", "")
ALGORITHM = os.environ.get("ALGORITHM", "HS256")

async def main():
    engine = create_async_engine(DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    async with async_session() as session:
        # Get user id
        result = await session.execute(text("SELECT id, email FROM users WHERE is_active=true LIMIT 1"))
        row = result.fetchone()
        user_id, email = str(row[0]), row[1]
        print(f"User: {email} ({user_id})")
        
        # Quick DB check on question_attempts
        result2 = await session.execute(text("""
            SELECT d.name, d.weight,
                   COUNT(DISTINCT qa.id) as attempts,
                   SUM(CASE WHEN qa.is_correct THEN 1 ELSE 0 END) as correct,
                   COUNT(DISTINCT q.id) as questions
            FROM disciplines d
            LEFT JOIN questions q ON q.discipline_id = d.id
            LEFT JOIN question_attempts qa ON qa.question_id = q.id AND qa.user_id = :uid
            WHERE d.exam_id = '41a61fc9-49df-43be-9bd3-8efb0d64cd82'::uuid
            GROUP BY d.id, d.name, d.weight
            ORDER BY d.weight DESC
        """), {"uid": user_id})
        rows = result2.fetchall()
        print("\n=== DB DIRECT ===")
        for r in rows:
            pct = round(r[3]/r[2]*100,1) if r[2] > 0 else 0
            print(f"  {r[0]}: weight={r[1]}, attempts={r[2]}, correct={r[3]}, questions={r[4]}, acc={pct}%")

    # Create JWT token
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(hours=1),
        "iat": datetime.now(timezone.utc),
    }
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    print(f"\nToken: {token[:50]}...")

    # Call the API
    exam_id = "41a61fc9-49df-43be-9bd3-8efb0d64cd82"
    url = f"http://localhost:8000/api/v1/catalog/dashboard-stats?exam_id={exam_id}"
    
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(url, headers={"Authorization": f"Bearer {token}"})
        print(f"\nAPI Status: {resp.status_code}")
        if resp.status_code == 200:
            data = resp.json()
            discs = data.get("disciplines", [])
            print(f"Disciplines count: {len(discs)}")
            for d in discs:
                print(f"\n  {d['name']}")
                print(f"    weight={d.get('weight')} is_priority={d.get('is_priority')}")
                print(f"    attempts={d.get('attempts_count')} questions={d.get('questions_count')} acc={d.get('accuracy_percent')}%")
                topics = d.get('topics', [])
                print(f"    topics({len(topics)}): statuses={list(set(t['status'] for t in topics))}")
            rec = data.get("next_recommendation")
            print(f"\nnext_recommendation: {json.dumps(rec, ensure_ascii=False)}")
        else:
            print(f"Error body: {resp.text[:800]}")

asyncio.run(main())
