"""ms-analisis: métricas de la respuesta, puntaje y recomendaciones (Python / FastAPI)."""
import json
import logging
import uuid
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import service
from .analysis.metrics import TranscripcionVacia
from .db import Base, SessionLocal, engine, get_db
from .models import MULETILLAS_INICIALES, Muletilla
from .schemas import MuletillaEstadoIn, MuletillaIn, MuletillaOut, ResultadoOut
from .security import AuthUser, llamada_interna, requiere_rol
from .transcripcion import ErrorTranscripcion

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
log = logging.getLogger("ms-analisis")


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.scalar(select(Muletilla).limit(1)) is None:
            db.add_all([Muletilla(palabra=p, activa=True) for p in MULETILLAS_INICIALES])
            db.commit()
    yield


app = FastAPI(title="InterviewAI · ms-analisis", version="1.0.0", lifespan=lifespan)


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


# ---------------------------------------------------------------- interno (llamado por ms-practica)

@app.post("/internal/analizar", response_model=ResultadoOut, dependencies=[Depends(llamada_interna)])
def analizar(
    id_practica: uuid.UUID = Form(...),
    duracion_seg: int = Form(..., ge=10, le=180),
    tiempo_min_seg: int = Form(60),
    tiempo_max_seg: int = Form(120),
    conceptos: str = Form(..., description="Lista JSON de conceptos clave"),
    texto_simulado: str | None = Form(None),
    audio: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    # Validación explícita (un assert se elimina al ejecutar Python con -O)
    try:
        lista = json.loads(conceptos)
    except ValueError:
        lista = None
    if not isinstance(lista, list) or not all(isinstance(c, str) for c in lista):
        raise HTTPException(status_code=400, detail="conceptos debe ser una lista JSON de textos")

    try:
        res = service.analizar(
            db, id_practica=id_practica, audio=audio.file.read(), nombre=audio.filename or "respuesta.webm",
            content_type=audio.content_type or "application/octet-stream", duracion_seg=duracion_seg,
            conceptos=lista, tiempo_min=tiempo_min_seg, tiempo_max=tiempo_max_seg, texto_simulado=texto_simulado)
    except TranscripcionVacia:
        # RN-04: no se calculan métricas; la práctica queda pendiente de análisis
        raise HTTPException(status_code=422, detail="transcripcion_vacia")
    except ErrorTranscripcion as e:
        log.warning("Fallo de transcripción para la práctica %s: %s", id_practica, e)
        raise HTTPException(status_code=502, detail="servicio_transcripcion_no_disponible")
    except IntegrityError:
        db.rollback()  # otro reintento guardó el resultado al mismo tiempo
        res = service.resultado_por_practica(db, id_practica)
    return service.a_salida(db, res)


@app.get("/internal/resultados/{id_practica}", response_model=ResultadoOut, dependencies=[Depends(llamada_interna)])
def resultado(id_practica: uuid.UUID, db: Session = Depends(get_db)):
    res = service.resultado_por_practica(db, id_practica)
    if res is None:
        raise HTTPException(status_code=404, detail="La práctica no tiene resultado de análisis.")
    return service.a_salida(db, res)


# ---------------------------------------------------------------- catálogo de muletillas (ADMINISTRADOR)

solo_admin = requiere_rol("ADMINISTRADOR")


@app.get("/api/analisis/muletillas", response_model=list[MuletillaOut])
def listar_muletillas(db: Session = Depends(get_db), _: AuthUser = Depends(solo_admin)):
    return [MuletillaOut(id_muletilla=m.id_muletilla, palabra=m.palabra, activa=m.activa)
            for m in db.scalars(select(Muletilla).order_by(Muletilla.palabra))]


@app.post("/api/analisis/muletillas", response_model=MuletillaOut, status_code=201)
def crear_muletilla(body: MuletillaIn, db: Session = Depends(get_db), _: AuthUser = Depends(solo_admin)):
    palabra = " ".join(body.palabra.lower().split())
    if db.scalar(select(Muletilla).where(Muletilla.palabra == palabra)):
        raise HTTPException(status_code=409, detail="La muletilla ya existe.")
    m = Muletilla(palabra=palabra, activa=True)
    db.add(m)
    db.commit()
    return MuletillaOut(id_muletilla=m.id_muletilla, palabra=m.palabra, activa=m.activa)


@app.patch("/api/analisis/muletillas/{id_muletilla}", response_model=MuletillaOut)
def cambiar_muletilla(id_muletilla: uuid.UUID, body: MuletillaEstadoIn, db: Session = Depends(get_db),
                      _: AuthUser = Depends(solo_admin)):
    m = db.get(Muletilla, id_muletilla)
    if m is None:
        raise HTTPException(status_code=404, detail="Muletilla no encontrada.")
    m.activa = body.activa
    db.commit()
    return MuletillaOut(id_muletilla=m.id_muletilla, palabra=m.palabra, activa=m.activa)
