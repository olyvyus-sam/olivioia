from typing import Annotated, List
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.user import User, UserRoleEnum
from app.schemas.user import UserRead

router = APIRouter()


@router.get(
    "",
    response_model=List[UserRead],
    dependencies=[Depends(require_role([UserRoleEnum.ADMIN, UserRoleEnum.AUDITOR]))],
)
async def list_users(
    db: AsyncSession = Depends(get_db),
    skip: int = 0,
    limit: int = 50,
):
    """Lista usuários da plataforma (Apenas para Administradores e Auditores)."""
    result = await db.execute(select(User).offset(skip).limit(limit))
    return result.scalars().all()
