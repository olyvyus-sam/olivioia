from typing import Dict
from pydantic import BaseModel, Field


class HealthCheckResponse(BaseModel):
    status: str = Field(..., example="healthy")
    environment: str = Field(..., example="development")
    version: str = Field(..., example="0.1.0")
    services: Dict[str, str] = Field(..., example={"database": "healthy", "redis": "healthy"})
