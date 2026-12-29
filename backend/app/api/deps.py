from datetime import datetime, timezone
from typing import Annotated, Optional
import uuid
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_token
from app.models.control_center import AdminSession
from app.models.user import User, UserRoleEnum
from app.schemas.user import TokenPayload

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login",
    auto_error=False,
)

ADMIN_COOKIE_NAME = "moy_admin_session"


async def get_current_user(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    token: Annotated[Optional[str], Depends(oauth2_scheme)],
) -> User:
    """Valida o token JWT (Bearer ou cookie HttpOnly administrativo) e retorna o usuário autenticado."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciais inválidas ou expiradas",
        headers={"WWW-Authenticate": "Bearer"},
    )
    effective_token = token or request.cookies.get("moy_student_session") or request.cookies.get(ADMIN_COOKIE_NAME)
    if not effective_token:
        raise credentials_exception

    payload = decode_token(effective_token)
    if not payload:
        raise credentials_exception

    user_id_str = payload.get("sub")
    token_type = payload.get("type")
    if user_id_str is None or token_type != "access":
        raise credentials_exception

    try:
        user_uuid = uuid.UUID(user_id_str)
    except ValueError:
        raise credentials_exception

    # Se for sessão administrativa com jti, verificar revogação no servidor
    if payload.get("scope") == "admin" and payload.get("jti"):
        sess = (
            await db.execute(select(AdminSession).where(AdminSession.jti == str(payload["jti"])))
        ).scalar_one_or_none()
        now = datetime.now(timezone.utc)
        if not sess or sess.user_id != user_uuid or sess.revoked_at is not None or sess.expires_at <= now:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sessão administrativa expirada ou revogada",
                headers={"WWW-Authenticate": "Bearer"},
            )

    result = await db.execute(select(User).where(User.id == user_uuid))
    user = result.scalar_one_or_none()
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Usuário desativado"
        )
    from app.core.csrf_protection import validate_csrf_and_origin
    validate_csrf_and_origin(request, expected_subject=str(user.id))
    return user


def require_role(allowed_roles):
    """Decorator/Dependency para autorização baseada em papéis (RBAC)."""
    roles_seq = allowed_roles if isinstance(allowed_roles, (list, tuple, set)) else [allowed_roles]

    async def role_checker(current_user: Annotated[User, Depends(get_current_user)]) -> User:
        user_role_str = current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role)
        allowed_strs = [r.value if hasattr(r, "value") else str(r) for r in roles_seq]
        if user_role_str == "admin" or user_role_str in allowed_strs:
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso não autorizado para este perfil",
        )
    return role_checker


async def require_active_access(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Garante no backend que o usuário possui trial ou assinatura ativa (admins sempre liberados)."""
    from app.services.access_control import AccessControlService

    await AccessControlService.enforce_active_access(db, current_user)
    return current_user
