"""ResultadoAnalisis, Recomendacion, Muletilla y DetalleMuletilla (DER de InterviewAI).

id_practica referencia una práctica de ms-practica (otra base de datos): no lleva FK.
"""
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (Boolean, CheckConstraint, DateTime, ForeignKey, Integer, Numeric, String, Text, Uuid)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def ahora() -> datetime:
    return datetime.now(timezone.utc)


class Muletilla(Base):
    __tablename__ = "muletilla"

    id_muletilla: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    palabra: Mapped[str] = mapped_column(String(30), unique=True)
    activa: Mapped[bool] = mapped_column(Boolean, default=True)


class ResultadoAnalisis(Base):
    __tablename__ = "resultado_analisis"
    __table_args__ = (CheckConstraint("puntaje_general BETWEEN 0 AND 100", name="ck_puntaje_rango"),)

    id_resultado: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    id_practica: Mapped[uuid.UUID] = mapped_column(Uuid, unique=True)
    transcripcion: Mapped[str] = mapped_column(Text)
    duracion_seg: Mapped[int] = mapped_column(Integer)
    total_palabras: Mapped[int] = mapped_column(Integer)
    total_muletillas: Mapped[int] = mapped_column(Integer)
    muletillas_por_min: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    palabras_por_min: Mapped[Decimal] = mapped_column(Numeric(5, 1))
    cobertura_conceptos: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    nota_fluidez: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    nota_ritmo: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    nota_contenido: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    nota_duracion: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    puntaje_general: Mapped[int] = mapped_column(Integer)
    # Para el reporte: qué conceptos se mencionaron y cuáles faltaron (separados por comas)
    conceptos_encontrados: Mapped[str] = mapped_column(Text, default="")
    conceptos_faltantes: Mapped[str] = mapped_column(Text, default="")
    tiempo_min_seg: Mapped[int] = mapped_column(Integer, default=60)
    tiempo_max_seg: Mapped[int] = mapped_column(Integer, default=120)
    fecha_analisis: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=ahora)

    recomendaciones: Mapped[list["Recomendacion"]] = relationship(
        back_populates="resultado", cascade="all, delete-orphan", lazy="selectin")
    detalles: Mapped[list["DetalleMuletilla"]] = relationship(
        back_populates="resultado", cascade="all, delete-orphan", lazy="selectin")


class Recomendacion(Base):
    __tablename__ = "recomendacion"
    __table_args__ = (CheckConstraint("criterio IN ('fluidez','ritmo','contenido','duracion')",
                                      name="ck_recomendacion_criterio"),)

    id_recomendacion: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    id_resultado: Mapped[uuid.UUID] = mapped_column(ForeignKey("resultado_analisis.id_resultado", ondelete="CASCADE"))
    criterio: Mapped[str] = mapped_column(String(20))
    texto: Mapped[str] = mapped_column(Text)

    resultado: Mapped[ResultadoAnalisis] = relationship(back_populates="recomendaciones")


class DetalleMuletilla(Base):
    __tablename__ = "detalle_muletilla"
    __table_args__ = (CheckConstraint("cantidad > 0", name="ck_detalle_cantidad"),)

    id_detalle: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    id_resultado: Mapped[uuid.UUID] = mapped_column(ForeignKey("resultado_analisis.id_resultado", ondelete="CASCADE"))
    id_muletilla: Mapped[uuid.UUID] = mapped_column(ForeignKey("muletilla.id_muletilla"))
    cantidad: Mapped[int] = mapped_column(Integer)

    resultado: Mapped[ResultadoAnalisis] = relationship(back_populates="detalles")
    muletilla: Mapped[Muletilla] = relationship(lazy="joined")


MULETILLAS_INICIALES = ["eh", "este", "o sea", "bueno", "tipo", "pues", "ehm"]  # RN-04
