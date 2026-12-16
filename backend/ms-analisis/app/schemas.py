import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class DetalleMuletillaOut(BaseModel):
    muletilla: str
    cantidad: int


class RecomendacionOut(BaseModel):
    criterio: str
    texto: str


class SegmentoOut(BaseModel):
    texto: str
    muletilla: bool


class ResultadoOut(BaseModel):
    id_resultado: uuid.UUID
    id_practica: uuid.UUID
    transcripcion: str
    segmentos: list[SegmentoOut]
    duracion_seg: int
    tiempo_min_seg: int
    tiempo_max_seg: int
    total_palabras: int
    total_muletillas: int
    muletillas_por_min: float
    palabras_por_min: float
    cobertura_conceptos: float
    conceptos_encontrados: list[str]
    conceptos_faltantes: list[str]
    nota_fluidez: float
    nota_ritmo: float
    nota_contenido: float
    nota_duracion: float
    puntaje_general: int
    pesos: dict[str, float]
    muletillas: list[DetalleMuletillaOut]
    recomendaciones: list[RecomendacionOut]
    fecha_analisis: datetime


class MuletillaIn(BaseModel):
    palabra: str = Field(min_length=1, max_length=30)


class MuletillaEstadoIn(BaseModel):
    activa: bool


class MuletillaOut(BaseModel):
    id_muletilla: uuid.UUID
    palabra: str
    activa: bool
