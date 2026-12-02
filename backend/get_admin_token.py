import asyncio
from app.core.database import AsyncSessionLocal
from sqlalchemy import select
from app.models.user import User, UserRoleEnum
from app.core.security import create_access_token

async def test():
    async with AsyncSessionLocal() as session:
        result = await session.execute(select(User).where(User.role == UserRoleEnum.ADMIN))
        admin = result.scalars().first()
        if admin:
            token = create_access_token(subject=str(admin.id))
            print("ADMIN_TOKEN:" + token)
        else:
            print("NO_ADMIN")

asyncio.run(test())
