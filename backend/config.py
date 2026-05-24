from pydantic_settings import BaseSettings
from pydantic import Field

class Settings(BaseSettings):
    DATABASE_URL: str = Field(
        default="postgresql://postgres:postgres@localhost:5432/atopcar",
        validation_alias="DATABASE_URL"
    )
    SECRET_KEY: str = Field(
        default="super_secret_atopcar_development_key",
        validation_alias="SECRET_KEY"
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    
    # Altura estándar del tag sobre el nivel del suelo en centímetros (1 metro)
    DEFAULT_TAG_HEIGHT_CM: int = 100

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

settings = Settings()
