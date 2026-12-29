from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.admin_rbac import require_admin_user
from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import get_password_hash, verify_password
from app.models.user import User, UserPreference
from app.schemas.user import UserRead
from app.services.cpf_security import mask_cpf

router = APIRouter()


class UserPreferencesUpdate(BaseModel):
    theme: str = Field(default="system", max_length=20)
    hours_per_day: float = Field(default=3.0, ge=0.5, le=16.0)
    preferred_study_mode: str = Field(default="intermediate", max_length=50)
    daily_questions_goal: int = Field(default=20, ge=5, le=300)
    daily_flashcards_goal: int = Field(default=15, ge=5, le=300)
    target_exam_date: Optional[str] = Field(default=None, max_length=20)


class UserProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)


class PasswordChangePayload(BaseModel):
    current_password: str = Field(..., min_length=4, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


async def _get_or_create_prefs(db: AsyncSession, user: User) -> UserPreference:
    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == user.id))
    ).scalar_one_or_none()
    if not pref:
        pref = UserPreference(
            user_id=user.id,
            theme="system",
            hours_per_day=3.0,
            preferred_study_mode="intermediate",
            settings_payload={"daily_questions_goal": 20, "daily_flashcards_goal": 15},
        )
        db.add(pref)
        await db.commit()
        await db.refresh(pref)
    return pref


@router.get("/me/preferences")
async def get_my_preferences(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Retorna dados do perfil, metas diárias individuais e preferências do estudante."""
    pref = await _get_or_create_prefs(db, current_user)
    payload = pref.settings_payload or {}
    return {
        "user_id": str(current_user.id),
        "email": current_user.email,
        "full_name": current_user.full_name,
        "cpf": mask_cpf(current_user.cpf) if current_user.cpf else None,
        "is_verified": bool(current_user.is_verified),
        "role": current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role),
        "theme": pref.theme,
        "hours_per_day": float(pref.hours_per_day),
        "preferred_study_mode": pref.preferred_study_mode,
        "daily_questions_goal": int(payload.get("daily_questions_goal", 20)),
        "daily_flashcards_goal": int(payload.get("daily_flashcards_goal", 15)),
        "target_exam_date": payload.get("target_exam_date"),
    }


@router.put("/me/preferences")
async def update_my_preferences(
    body: UserPreferencesUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Atualiza metas diárias individuais, ritmo de estudo e preferências de tema."""
    pref = await _get_or_create_prefs(db, current_user)
    pref.theme = body.theme
    pref.hours_per_day = body.hours_per_day
    pref.preferred_study_mode = body.preferred_study_mode
    new_payload = dict(pref.settings_payload or {})
    new_payload["daily_questions_goal"] = body.daily_questions_goal
    new_payload["daily_flashcards_goal"] = body.daily_flashcards_goal
    new_payload["target_exam_date"] = body.target_exam_date
    pref.settings_payload = new_payload
    await db.commit()
    await db.refresh(pref)
    return await get_my_preferences(db=db, current_user=current_user)


@router.patch("/me/profile")
async def update_my_profile(
    body: UserProfileUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Atualiza o nome de exibição do estudante."""
    current_user.full_name = body.full_name.strip()
    await db.commit()
    await db.refresh(current_user)
    return {
        "message": "Perfil atualizado com sucesso.",
        "full_name": current_user.full_name,
    }


@router.post("/me/change-password")
async def change_my_password(
    body: PasswordChangePayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, str]:
    """Altera a senha do estudante mediante verificação da senha atual."""
    if not verify_password(body.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A senha atual informada está incorreta.",
        )
    if body.current_password == body.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A nova senha deve ser diferente da senha atual.",
        )
    current_user.hashed_password = get_password_hash(body.new_password)
    await db.commit()
    return {"message": "Senha alterada com sucesso."}


@router.get(
    "",
    response_model=List[UserRead],
    dependencies=[Depends(require_admin_user("users:read"))],
)
async def list_users(
    db: AsyncSession = Depends(get_db),
    skip: int = 0,
    limit: int = 50,
):
    """Lista usuários da plataforma (Apenas para Administradores e Auditores)."""
    result = await db.execute(select(User).offset(skip).limit(limit))
    return result.scalars().all()
