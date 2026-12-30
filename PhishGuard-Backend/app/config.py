from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, model_validator


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    origins: str = "http://localhost:3000"
    cookie_secure: bool = False
    session_hours: int = Field(24, ge=1, le=168)
    prediction_mode: Literal["rules", "ai"] = "rules"
    ai_url: Literal[
        "http://localhost:8001/predict",
        "http://127.0.0.1:8001/predict",
        "http://ai-service:8001/predict",
        "http://host.docker.internal:8001/predict",
    ] = "http://localhost:8001/predict"
    low: float = 0.30
    high: float = 0.70
    binary: float = 0.50

    @property
    def allowed(self):
        return [s.strip() for s in self.origins.split(",")]

    @model_validator(mode="after")
    def validate_settings(self):
        if not (0 <= self.low < self.high <= 1 and 0 <= self.binary <= 1) or any(
            round(x, 6) != x for x in (self.low, self.high, self.binary)
        ):
            raise ValueError("Ngưỡng phải trong [0,1], tối đa 6 số lẻ, LOW < HIGH")
        if any(
            not s.startswith(("http://", "https://")) or "*" in s or s.endswith("/")
            for s in self.allowed
        ):
            raise ValueError("ORIGINS phải liệt kê từng origin")
        if any(s.startswith("https://") for s in self.allowed):
            self.cookie_secure = True
        return self


cfg = Settings()
