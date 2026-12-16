"""ServicioPractica: ciclo de vida de la práctica (diagrama de estados 5.3)."""
from __future__ import annotations

import logging
import os
import uuid
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from . import clients
from .config import get_settings
from .models import ANALIZADA, FALLIDA, GRABANDO, PENDIENTE, Practica, ahora
from .security import AuthUser

log = logging.getLogger("practica")


# ------------------------------------------------------------------ utilidades de fecha

def _tz() -> ZoneInfo:
    return ZoneInfo(get_settings().zona_horaria)


def inicio_dia_local(d: date | None = None) -> datetime:
    d = d or datetime.now(_tz()).date()
    return datetime.combine(d, time.min, tzinfo=_tz()).astimezone(timezone.utc)


# ------------------------------------------------------------------ reglas

def analisis_hoy(db: Session, id_usuario: uuid.UUID) -> int:
    """RN-08: respuestas enviadas a análisis hoy (hora de Ecuador)."""
    return db.scalar(select(func.count()).select_from(Practica).where(
        Practica.id_usuario == id_usuario, Practica.fecha_envio_analisis >= inicio_dia_local())) or 0


def verificar_cuota(db: Session, id_usuario: uuid.UUID) -> None:
    cuota = get_settings().cuota_diaria
    if analisis_hoy(db, id_usuario) >= cuota:
        raise HTTPException(status_code=429,
                            detail=f"Alcanzaste el límite de {cuota} análisis por día. Podrás practicar de nuevo mañana.")


def obtener_propia(db: Session, id_practica: uuid.UUID, user: AuthUser) -> Practica:
    """Solo el postulante dueño accede a su práctica (control de propiedad, RNF-02)."""
    p = db.get(Practica, id_practica)
    if p is None:
        raise HTTPException(status_code=404, detail="Práctica no encontrada.")
    if p.id_usuario != user.id:
        log.warning("Acceso denegado: %s intentó acceder a la práctica %s de otro usuario", user.correo, id_practica)
        raise HTTPException(status_code=403, detail="Acceso denegado")
    return p


# ------------------------------------------------------------------ transiciones

def iniciar(db: Session, user: AuthUser, id_tipo: uuid.UUID, nerviosismo_antes: int | None,
            id_pregunta: uuid.UUID | None = None) -> tuple[Practica, dict]:
    verificar_cuota(db, user.id)
    try:
        if id_pregunta:
            q = clients.pregunta_elegida(id_pregunta)
            if q["idTipo"] != str(id_tipo):
                raise HTTPException(status_code=400, detail="La pregunta no corresponde al tipo de entrevista elegido.")
        else:
            q = clients.pregunta_aleatoria(id_tipo)
    except clients.SinPreguntas as e:
        raise HTTPException(status_code=404, detail=str(e))
    except clients.ServicioNoDisponible:
        raise HTTPException(status_code=503, detail="El banco de preguntas no está disponible. Intenta más tarde.")
    # Un intento que nunca se envió (sin audio ni análisis, no cuenta en la cuota) se descarta al pedir
    # otra pregunta: así cambiar de tipo o de pregunta no llena el historial de prácticas vacías.
    db.execute(delete(Practica).where(Practica.id_usuario == user.id, Practica.estado == GRABANDO))
    p = Practica(id_usuario=user.id, id_pregunta=uuid.UUID(q["id"]), id_tipo=uuid.UUID(q["idTipo"]),
                 tipo_nombre=q["tipoNombre"], enunciado_pregunta=q["enunciado"],
                 nerviosismo_antes=nerviosismo_antes, estado=GRABANDO)
    db.add(p)
    db.commit()
    return p, q


def finalizar_grabacion(db: Session, p: Practica, audio: bytes, content_type: str, duracion_seg: int,
                        texto_simulado: str | None) -> str | None:
    """Devuelve un mensaje si la práctica no quedó analizada."""
    s = get_settings()
    if p.estado != GRABANDO:
        raise HTTPException(status_code=409, detail="Esta práctica ya tiene una respuesta enviada.")
    if duracion_seg > s.duracion_max_seg:
        raise HTTPException(status_code=422, detail=f"La respuesta no puede superar {s.duracion_max_seg} segundos.")
    if duracion_seg < s.duracion_min_seg:
        # RN-03: con menos de 10 s no se analiza y se pide repetir
        p.duracion_seg = duracion_seg
        p.estado = FALLIDA
        db.commit()
        return f"La respuesta duró menos de {s.duracion_min_seg} segundos y no se analizó. Inicia una nueva práctica."
    if not audio:
        raise HTTPException(status_code=400, detail="El archivo de audio está vacío.")
    verificar_cuota(db, p.id_usuario)

    os.makedirs(s.audio_dir, exist_ok=True)
    ruta = os.path.join(s.audio_dir, f"{p.id_practica}.audio")
    with open(ruta, "wb") as f:
        f.write(audio)

    p.duracion_seg = duracion_seg
    p.ruta_audio_temporal = ruta
    p.audio_content_type = content_type
    p.texto_simulado = texto_simulado
    p.estado = PENDIENTE
    p.fecha_envio_analisis = ahora()
    db.commit()
    return procesar_analisis(db, p)


def procesar_analisis(db: Session, p: Practica) -> str | None:
    """Pide el análisis a ms-analisis. Si falla, la práctica sigue pendiente y se reintenta (RF-05)."""
    if p.estado != PENDIENTE:
        return None
    if not p.ruta_audio_temporal or not os.path.exists(p.ruta_audio_temporal):
        p.estado = FALLIDA
        p.ruta_audio_temporal = None
        db.commit()
        return "No se encontró el audio de la respuesta. Inicia una nueva práctica."
    try:
        q = clients.pregunta(p.id_pregunta)
    except clients.ServicioNoDisponible:
        return "Tu respuesta quedó pendiente de análisis; se reintentará automáticamente."

    with open(p.ruta_audio_temporal, "rb") as f:
        audio = f.read()
    p.intentos_analisis += 1
    try:
        res = clients.analizar(
            id_practica=p.id_practica, audio=audio, content_type=p.audio_content_type or "application/octet-stream",
            duracion_seg=p.duracion_seg, conceptos=q["conceptos"], tiempo_min=q["tiempoMinSeg"],
            tiempo_max=q["tiempoMaxSeg"], texto_simulado=p.texto_simulado)
    except clients.AnalisisPendiente as e:
        db.commit()
        log.info("Práctica %s pendiente de análisis (intento %s): %s", p.id_practica, p.intentos_analisis, e.motivo)
        return f"{e.motivo} Tu respuesta quedó pendiente de análisis; se reintentará automáticamente."

    p.puntaje_general = res["puntaje_general"]
    p.palabras_por_min = res["palabras_por_min"]
    p.muletillas_por_min = res["muletillas_por_min"]
    p.cobertura_conceptos = res["cobertura_conceptos"]
    p.fecha_analisis = ahora()
    p.estado = ANALIZADA
    borrar_audio(p)      # RN-09: el audio se elimina después del análisis
    p.texto_simulado = None
    db.commit()
    return None


def borrar_audio(p: Practica) -> None:
    if p.ruta_audio_temporal:
        try:
            os.remove(p.ruta_audio_temporal)
        except FileNotFoundError:
            pass
    p.ruta_audio_temporal = None


def vencida(p: Practica) -> bool:
    if p.fecha_envio_analisis is None:
        return False
    enviada = p.fecha_envio_analisis
    if enviada.tzinfo is None:          # algunos motores (SQLite) devuelven la fecha sin zona: se guarda en UTC
        enviada = enviada.replace(tzinfo=timezone.utc)
    return ahora() - enviada > timedelta(hours=get_settings().retencion_audio_horas)


def marcar_fallida_por_vencimiento(db: Session, p: Practica) -> None:
    p.estado = FALLIDA
    borrar_audio(p)      # RN-09: máximo 24 h para reintentar
    p.texto_simulado = None
    db.commit()
    log.info("Práctica %s fallida: 24 h sin análisis exitoso; audio eliminado", p.id_practica)


def mantenimiento(db: Session) -> None:
    """Tarea periódica: reintenta las prácticas pendientes y vence las de más de 24 h."""
    pendientes = db.scalars(select(Practica).where(Practica.estado == PENDIENTE)).all()
    for p in pendientes:
        if vencida(p):
            marcar_fallida_por_vencimiento(db, p)
        else:
            procesar_analisis(db, p)
