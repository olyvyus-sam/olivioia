import asyncio, os, json
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text
import httpx
from jose import jwt
from datetime import datetime, timedelta, timezone

DATABASE_URL = os.environ.get("DATABASE_URL", "").replace("postgresql://", "postgresql+asyncpg://")
SECRET_KEY = os.environ.get("SECRET_KEY", "concurso_dev_insecure_secret_key_change_in_production_min_32_bytes")
ALGORITHM = "HS256"

async def main():
    engine = create_async_engine(DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        result = await session.execute(text("SELECT id, email FROM users WHERE is_active=true LIMIT 1"))
        row = result.fetchone()
        user_id, email = str(row[0]), row[1]
        print(f"User: {email} ({user_id})")

    # Create JWT token matching security.py format exactly
    expire = datetime.now(timezone.utc) + timedelta(hours=2)
    payload = {
        "sub": user_id,
        "exp": expire,
        "type": "access",
    }
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    print(f"Token: {token[:60]}...")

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
                statuses = list(set(t['status'] for t in topics)) if topics else []
                print(f"    topics({len(topics)}): statuses={statuses}")
                if topics:
                    print(f"    sample topics: {[(t['title'][:25], t['status']) for t in topics[:3]]}")
            rec = data.get("next_recommendation")
            print(f"\nnext_recommendation: {json.dumps(rec, ensure_ascii=False)}")
        else:
            print(f"Error ({resp.status_code}): {resp.text[:1000]}")

asyncio.run(main())
