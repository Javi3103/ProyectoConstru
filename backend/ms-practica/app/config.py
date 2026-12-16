from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://interviewai:interviewai@localhost:5432/practica_db"
    jwt_secret: str
    internal_api_key: str
    banco_url: str = "http://localhost:8082"
    analisis_url: str = "http://localhost:8084"
    audio_dir: str = "/data/audios"
    zona_horaria: str = "America/Guayaquil"   # define el "día" de la cuota RN-08

    cuota_diaria: int = 10                    # RN-08
    duracion_min_seg: int = 10                # RN-03
    duracion_max_seg: int = 180               # RN-03
    retencion_audio_horas: int = 24           # RN-09
    timeout_analisis_seg: float = 60.0        # RF-05
    intervalo_reintentos_seg: int = 300
    tamano_max_audio_mb: int = 15


@lru_cache
def get_settings() -> Settings:
    return Settings()
