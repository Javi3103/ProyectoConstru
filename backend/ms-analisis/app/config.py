from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://interviewai:interviewai@localhost:5432/analisis_db"
    jwt_secret: str
    internal_api_key: str

    # Adaptador de transcripción (RNF-09): mock | gemini | openai_compatible
    transcripcion_provider: str = "mock"
    transcripcion_base_url: str = "https://api.openai.com/v1"
    transcripcion_api_key: str = ""
    transcripcion_model: str = "whisper-1"
    transcripcion_timeout_seg: float = 55.0


@lru_cache
def get_settings() -> Settings:
    return Settings()
