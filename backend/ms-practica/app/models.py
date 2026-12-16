"""Practica (DER de InterviewAI).

id_usuario e id_pregunta referencian datos de ms-auth y ms-banco (otras bases): no llevan FK.
Se guarda una copia del tipo y del enunciado, y un resumen del resultado, para que el historial y
la gráfica de progreso no dependan de llamar a otros servicios en cada consulta.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, Float, Integer, SmallInteger, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base

GRABANDO = "grabando"
PENDIENTE = "pendiente_analisis"
ANALIZADA = "analizada"
FALLIDA = "fallida"


def ahora() -> datetime:
    return datetime.now(timezone.utc)


class Practica(Base):
    __tablename__ = "practica"
    __table_args__ = (
        CheckConstraint("estado IN ('grabando','pendiente_analisis','analizada','fallida')", name="ck_practica_estado"),
        CheckConstraint("nerviosismo_antes BETWEEN 1 AND 5", name="ck_nerviosismo_antes"),
        CheckConstraint("nerviosismo_despues BETWEEN 1 AND 5", name="ck_nerviosismo_despues"),
        CheckConstraint("duracion_seg IS NULL OR duracion_seg BETWEEN 1 AND 180", name="ck_duracion"),
    )

    id_practica: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    id_usuario: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    id_pregunta: Mapped[uuid.UUID] = mapped_column(Uuid)
    fecha_inicio: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=ahora)
    duracion_seg: Mapped[int | None] = mapped_column(Integer)
    estado: Mapped[str] = mapped_column(String(30), default=GRABANDO)
    nerviosismo_antes: Mapped[int | None] = mapped_column(SmallInteger)
    nerviosismo_despues: Mapped[int | None] = mapped_column(SmallInteger)
    ruta_audio_temporal: Mapped[str | None] = mapped_column(String(255))

    # Copia de datos de la pregunta (ms-banco)
    id_tipo: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    tipo_nombre: Mapped[str] = mapped_column(String(50))
    enunciado_pregunta: Mapped[str] = mapped_column(Text)

    # Control del análisis (RN-08 y RN-09)
    fecha_envio_analisis: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    intentos_analisis: Mapped[int] = mapped_column(Integer, default=0)
    audio_content_type: Mapped[str | None] = mapped_column(String(100))
    texto_simulado: Mapped[str | None] = mapped_column(Text)   # solo con el proveedor mock de transcripción

    # Resumen del resultado (ms-analisis) para historial y gráfica
    puntaje_general: Mapped[int | None] = mapped_column(Integer)
    palabras_por_min: Mapped[float | None] = mapped_column(Float)
    muletillas_por_min: Mapped[float | None] = mapped_column(Float)
    cobertura_conceptos: Mapped[float | None] = mapped_column(Float)
    fecha_analisis: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
