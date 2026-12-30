import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field
from app.models.user import UserRoleEnum


class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=255)
    cpf: Optional[str] = Field(None, max_length=14)
    role: UserRoleEnum = UserRoleEnum.STUDENT


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=255)
    cpf: str = Field(..., min_length=11, max_length=14)
    password: str = Field(..., min_length=8, max_length=128)
    accepted_terms: bool = False
    presented_documents: Optional[dict[str, dict[str, str]]] = None
    marketing_opt_in: bool = False
    website: Optional[str] = Field(default=None, max_length=200)  # Honeypot anti-bot
    turnstile_token: Optional[str] = Field(default=None, max_length=2048)


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    cpf: Optional[str] = Field(None, max_length=14)
    password: Optional[str] = Field(None, min_length=8, max_length=128)


class UserRead(UserBase):
    id: uuid.UUID
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class TokenPayload(BaseModel):
    sub: Optional[str] = None
    exp: Optional[int] = None
    type: Optional[str] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordCpfRequest(BaseModel):
    cpf: str = Field(..., min_length=11, max_length=14)


class ForgotPasswordCpfResponse(BaseModel):
    masked_email: str
    message: str
