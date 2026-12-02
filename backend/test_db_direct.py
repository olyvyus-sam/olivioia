import os, asyncio
import httpx

DATABASE_URL = os.environ.get("DATABASE_URL", "")
SECRET_KEY = os.environ.get("SECRET_KEY", os.environ.get("JWT_SECRET_KEY", ""))
print(f"DB: {DATABASE_URL[:60]}...")
print(f"SECRET: {SECRET_KEY[:20]}...")

# Try direct JWT creation
import jwt as pyjwt
from datetime import datetime, timedelta, timezone

# Find secret key
for env_key in ["SECRET_KEY", "JWT_SECRET_KEY", "ACCESS_TOKEN_SECRET", "ALGORITHM"]:
    val = os.environ.get(env_key, "")
    if val:
        print(f"  {env_key}={val[:30]}")

async def main():
    # Use asyncpg directly
    db_url = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://").replace("postgresql+asyncpg+asyncpg://", "postgresql+asyncpg://")
    
    from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy import text
    
    engine = create_async_engine(db_url, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    async with async_session() as session:
        # Get user id and email
        result = await session.execute(text("SELECT id, email FROM users WHERE is_active=true LIMIT 1"))
        row = result.fetchone()
        if not row:
            print("No active user found")
            return
        user_id, email = str(row[0]), row[1]
        print(f"\nUser: {email} ({user_id})")
        
        # Check disciplines data
        result2 = await session.execute(text("""
            SELECT d.name, d.weight, 
                   COUNT(DISTINCT a.id) as attempts,
                   SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END) as correct,
                   COUNT(DISTINCT q.id) as questions
            FROM disciplines d
            LEFT JOIN questions q ON q.discipline_id = d.id
            LEFT JOIN attempts a ON a.question_id = q.id AND a.user_id = :uid
            WHERE d.exam_id = '41a61fc9-49df-43be-9bd3-8efb0d64cd82'::uuid
            GROUP BY d.id, d.name, d.weight
            ORDER BY d.weight DESC
        """), {"uid": user_id})
        
        rows = result2.fetchall()
        print(f"\n=== DISCIPLINES FROM DB (user {email}) ===")
        for r in rows:
            print(f"  {r[0]}: weight={r[1]}, attempts={r[2]}, correct={r[3]}, questions={r[4]}")

asyncio.run(main())
