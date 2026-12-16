"""ms-practica: simulación de entrevistas, historial y progreso del postulante (Python / FastAPI)."""
import logging
import math
import threading
import uuid
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import clients, service
from .config import get_settings
from .db import Base, SessionLocal, engine, get_db
from .models import ANALIZADA, GRABANDO, PENDIENTE, Practica
from .progreso import MIN_PRACTICAS, en_rango_ritmo, porcentaje_mejora
from .security import AuthUser, requiere_rol

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
log = logging.getLogger("ms-practica")

_detener = threading.Event()


def _bucle_mantenimiento() -> None:
    intervalo = get_settings().intervalo_reintentos_seg
    while not _detener.wait(intervalo):
        try:
            with SessionLocal() as db:
                service.mantenimiento(db)
        except Exception:  # el hilo no debe morir por un error puntual
            log.exception("Error en el mantenimiento de prácticas pendientes")


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    hilo = threading.Thread(target=_bucle_mantenimiento, name="reintentos", daemon=True)
    hilo.start()
    yield
    _detener.set()


app = FastAPI(title="InterviewAI · ms-practica", version="1.0.0", lifespan=lifespan)

solo_postulante = requiere_rol("POSTULANTE")
solo_admin = requiere_rol("ADMINISTRADOR")


@app.exception_handler(HTTPException)
async def http_error(_: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": exc.detail, "status": exc.status_code})


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError):
    campos = {".".join(str(p) for p in e["loc"][1:]): e["msg"] for e in exc.errors()}
    return JSONResponse(status_code=400, content={"error": "Datos inválidos", "status": 400, "campos": campos})


@app.get("/health")
def health():
    return {"status": "UP"}


# ------------------------------------------------------------------ esquemas

class IniciarIn(BaseModel):
    id_tipo: uuid.UUID
    id_pregunta: uuid.UUID | None = None      # opcional: pregunta elegida al buscar por tema
    nerviosismo_antes: int | None = Field(default=None, ge=1, le=5)


class NerviosismoIn(BaseModel):
    nerviosismo_antes: int | None = Field(default=None, ge=1, le=5)
    nerviosismo_despues: int | None = Field(default=None, ge=1, le=5)


def practica_out(p: Practica, mensaje: str | None = None) -> dict:
    return {
        "id_practica": p.id_practica,
        "estado": p.estado,
        "id_tipo": p.id_tipo,
        "tipo_nombre": p.tipo_nombre,
        "id_pregunta": p.id_pregunta,
        "enunciado_pregunta": p.enunciado_pregunta,
        "fecha_inicio": p.fecha_inicio,
        "duracion_seg": p.duracion_seg,
        "nerviosismo_antes": p.nerviosismo_antes,
        "nerviosismo_despues": p.nerviosismo_despues,
        "puntaje_general": p.puntaje_general,
        "palabras_por_min": p.palabras_por_min,
        "muletillas_por_min": p.muletillas_por_min,
        "cobertura_conceptos": p.cobertura_conceptos,
        "fecha_analisis": p.fecha_analisis,
        "mensaje": mensaje,
    }


# ------------------------------------------------------------------ simulación (POSTULANTE)

@app.post("/api/practicas", status_code=201)
def iniciar(body: IniciarIn, db: Session = Depends(get_db), user: AuthUser = Depends(solo_postulante)):
    """RF-03: presenta una pregunta activa del tipo elegido. No devuelve los conceptos clave."""
    p, q = service.iniciar(db, user, body.id_tipo, body.nerviosismo_antes, body.id_pregunta)
    s = get_settings()
    return {
        **practica_out(p),
        "nivel": q["nivel"],
        "tiempo_recomendado": {"min_seg": q["tiempoMinSeg"], "max_seg": q["tiempoMaxSeg"]},
        "limites_grabacion": {"min_seg": s.duracion_min_seg, "max_seg": s.duracion_max_seg},
        "analisis_restantes_hoy": max(0, s.cuota_diaria - service.analisis_hoy(db, user.id)),
    }


@app.post("/api/practicas/{id_practica}/audio")
def enviar_audio(
    id_practica: uuid.UUID,
    audio: UploadFile = File(...),
    duracion_seg: int = Form(..., ge=1),
    texto_simulado: str | None = Form(None, description="Solo con TRANSCRIPCION_PROVIDER=mock"),
    db: Session = Depends(get_db),
    user: AuthUser = Depends(solo_postulante),
):
    """RF-04/RF-05: recibe la grabación, la envía a análisis y devuelve el estado de la práctica."""
    p = service.obtener_propia(db, id_practica, user)
    limite = get_settings().tamano_max_audio_mb * 1024 * 1024
    contenido = audio.file.read(limite + 1)
    if len(contenido) > limite:
        raise HTTPException(status_code=413, detail="El audio supera el tamaño permitido.")
    mensaje = service.finalizar_grabacion(db, p, contenido, audio.content_type or "application/octet-stream",
                                          duracion_seg, texto_simulado)
    return practica_out(p, mensaje)


@app.post("/api/practicas/{id_practica}/reintentar")
def reintentar(id_practica: uuid.UUID, db: Session = Depends(get_db), user: AuthUser = Depends(solo_postulante)):
    p = service.obtener_propia(db, id_practica, user)
    if p.estado != PENDIENTE:
        raise HTTPException(status_code=409, detail="Solo se reintentan prácticas pendientes de análisis.")
    if service.vencida(p):
        service.marcar_fallida_por_vencimiento(db, p)
        return practica_out(p, "Pasaron 24 horas sin un análisis exitoso; inicia una nueva práctica.")
    return practica_out(p, service.procesar_analisis(db, p))


@app.patch("/api/practicas/{id_practica}/nerviosismo")
def nerviosismo(id_practica: uuid.UUID, body: NerviosismoIn, db: Session = Depends(get_db),
                user: AuthUser = Depends(solo_postulante)):
    """Autoevaluación del nerviosismo (1 a 5) antes y después de la práctica."""
    p = service.obtener_propia(db, id_practica, user)
    if body.nerviosismo_antes is not None:
        p.nerviosismo_antes = body.nerviosismo_antes
    if body.nerviosismo_despues is not None:
        p.nerviosismo_despues = body.nerviosismo_despues
    db.commit()
    return practica_out(p)


# ------------------------------------------------------------------ historial y progreso (POSTULANTE)

@app.get("/api/practicas")
def historial(
    tipo: uuid.UUID | None = None,
    desde: date | None = None,
    hasta: date | None = None,
    estado: str | None = None,
    page: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: AuthUser = Depends(solo_postulante),
):
    """RF-11: historial propio con filtros por tipo y fechas, en páginas de 10 registros."""
    tamano = 10
    filtros = [Practica.id_usuario == user.id]
    if tipo:
        filtros.append(Practica.id_tipo == tipo)
    if desde:
        filtros.append(Practica.fecha_inicio >= service.inicio_dia_local(desde))
    if hasta:
        filtros.append(Practica.fecha_inicio < service.inicio_dia_local(hasta + timedelta(days=1)))
    if estado:
        filtros.append(Practica.estado == estado)
    else:   # los intentos sin enviar solo se ven si se piden explícitamente
        filtros.append(Practica.estado != GRABANDO)
    total = db.scalar(select(func.count()).select_from(Practica).where(*filtros)) or 0
    filas = db.scalars(select(Practica).where(*filtros).order_by(Practica.fecha_inicio.desc())
                       .offset(page * tamano).limit(tamano)).all()
    return {
        "content": [practica_out(p) for p in filas],
        "page": page,
        "size": tamano,
        "totalElements": total,
        "totalPages": math.ceil(total / tamano),
    }


@app.get("/api/practicas/progreso")
def progreso(tipo: uuid.UUID | None = None, db: Session = Depends(get_db),
             user: AuthUser = Depends(solo_postulante)):
    """RF-12 / RN-10: evolución del puntaje, muletillas/min y PPM; % de mejora con 6+ prácticas del mismo tipo."""
    filtros = [Practica.id_usuario == user.id, Practica.estado == ANALIZADA]
    if tipo:
        filtros.append(Practica.id_tipo == tipo)
    filas = db.scalars(select(Practica).where(*filtros).order_by(Practica.fecha_inicio)).all()
    serie = [{
        "id_practica": p.id_practica, "fecha": p.fecha_inicio, "tipo_nombre": p.tipo_nombre,
        "puntaje_general": p.puntaje_general, "muletillas_por_min": p.muletillas_por_min,
        "palabras_por_min": p.palabras_por_min, "nerviosismo_antes": p.nerviosismo_antes,
        "nerviosismo_despues": p.nerviosismo_despues,
    } for p in filas]

    mejora, mensaje = None, None
    if not tipo:
        mensaje = "Elige un tipo de entrevista para calcular el porcentaje de mejora."
    elif len(filas) < MIN_PRACTICAS:
        mensaje = f"Se necesitan al menos {MIN_PRACTICAS} prácticas del mismo tipo para calcular el porcentaje de mejora."
    else:
        mejora = {
            "puntaje_pct": porcentaje_mejora([p.puntaje_general for p in filas]),
            "reduccion_muletillas_pct": porcentaje_mejora([p.muletillas_por_min for p in filas], menor_es_mejor=True),
            "ritmo_en_rango_ultimas_3": en_rango_ritmo([p.palabras_por_min for p in filas]),
        }
    return {"tipo": tipo, "total_practicas": len(filas), "serie": serie, "mejora": mejora, "mensaje": mensaje}


# ------------------------------------------------------------------ estadísticas agregadas (ADMINISTRADOR)

@app.get("/api/practicas/estadisticas")
def estadisticas(db: Session = Depends(get_db), _: AuthUser = Depends(solo_admin)):
    """Solo datos agregados: el administrador no accede a reportes individuales."""
    por_estado = dict(db.execute(select(Practica.estado, func.count()).group_by(Practica.estado)).all())
    por_tipo = [
        {"tipo": t, "practicas": n, "puntaje_promedio": round(float(prom), 1) if prom is not None else None}
        for t, n, prom in db.execute(
            select(Practica.tipo_nombre, func.count(), func.avg(Practica.puntaje_general))
            .group_by(Practica.tipo_nombre).order_by(Practica.tipo_nombre)).all()
    ]
    hoy = db.scalar(select(func.count()).select_from(Practica)
                    .where(Practica.fecha_envio_analisis >= service.inicio_dia_local())) or 0
    usuarios = db.scalar(select(func.count(func.distinct(Practica.id_usuario)))) or 0
    return {"total_practicas": sum(por_estado.values()), "por_estado": por_estado, "por_tipo": por_tipo,
            "analisis_hoy": hoy, "postulantes_con_practicas": usuarios, "generado": datetime.now().isoformat()}


@app.get("/api/practicas/{id_practica}")
def detalle(id_practica: uuid.UUID, db: Session = Depends(get_db), user: AuthUser = Depends(solo_postulante)):
    return practica_out(service.obtener_propia(db, id_practica, user))


@app.get("/api/practicas/{id_practica}/reporte")
def reporte(id_practica: uuid.UUID, db: Session = Depends(get_db), user: AuthUser = Depends(solo_postulante)):
    """RF-09: reporte completo (transcripción con muletillas resaltadas, métricas, desglose y recomendaciones)."""
    p = service.obtener_propia(db, id_practica, user)
    if p.estado != ANALIZADA:
        raise HTTPException(status_code=409, detail=f"La práctica está en estado '{p.estado}' y aún no tiene reporte.")
    try:
        res = clients.resultado(p.id_practica)
    except clients.ServicioNoDisponible:
        raise HTTPException(status_code=503, detail="El servicio de análisis no está disponible. Intenta más tarde.")
    if res is None:
        raise HTTPException(status_code=404, detail="No se encontró el resultado del análisis.")
    return {"practica": practica_out(p), "resultado": res}
