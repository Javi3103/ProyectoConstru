"""Entorno aislado: SQLite temporal, carpeta de audios temporal y clientes HTTP simulados."""
import os
import tempfile
import time
import uuid

_tmp = tempfile.mkdtemp(prefix="practica-test-")
os.environ["DATABASE_URL"] = f"sqlite+pysqlite:///{_tmp}/test.db"
os.environ["JWT_SECRET"] = "secreto-de-pruebas-con-mas-de-32-caracteres-para-hs256"
os.environ["INTERNAL_API_KEY"] = "clave-interna-de-pruebas"
os.environ["AUDIO_DIR"] = f"{_tmp}/audios"
os.environ["INTERVALO_REINTENTOS_SEG"] = "3600"

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

TIPO = uuid.UUID("11111111-1111-1111-1111-111111111111")
PREGUNTA = {"id": "22222222-2222-2222-2222-222222222222", "idTipo": str(TIPO), "tipoNombre": "Técnica",
            "enunciado": "¿Qué es una API REST?", "nivel": "basico", "tiempoMinSeg": 20, "tiempoMaxSeg": 60,
            "estado": "activa", "conceptos": ["http", "json", "recursos"]}
RESULTADO = {"puntaje_general": 81, "palabras_por_min": 130.0, "muletillas_por_min": 2.0, "cobertura_conceptos": 66.7}


class Usuario:
    def __init__(self, rol: str = "POSTULANTE", mcp: bool = False):
        self.id = uuid.uuid4()
        claims = {"iss": "interviewai-auth", "sub": str(self.id), "correo": f"{rol.lower()}@x.com", "rol": rol,
                  "mcp": mcp, "exp": int(time.time()) + 3600}
        self.h = {"Authorization": "Bearer " + jwt.encode(claims, os.environ["JWT_SECRET"], algorithm="HS256")}


class ServiciosFalsos:
    """Reemplaza a ms-banco y ms-analisis. Cada prueba puede cambiar su comportamiento."""

    def __init__(self):
        self.analisis_error = None
        self.banco_error = None
        self.resultado = {"transcripcion": "hola"}
        self.analisis_llamadas = 0

    def pregunta_aleatoria(self, id_tipo):
        if self.banco_error:
            raise self.banco_error
        return PREGUNTA

    def pregunta(self, id_pregunta):
        if self.banco_error:
            raise self.banco_error
        return PREGUNTA

    def analizar(self, **kw):
        self.analisis_llamadas += 1
        if self.analisis_error:
            raise self.analisis_error
        return RESULTADO

    def resultado_de(self, id_practica):
        if isinstance(self.resultado, Exception):
            raise self.resultado
        return self.resultado


@pytest.fixture
def falsos(monkeypatch):
    from app import clients
    f = ServiciosFalsos()
    monkeypatch.setattr(clients, "pregunta_aleatoria", f.pregunta_aleatoria)
    monkeypatch.setattr(clients, "pregunta", f.pregunta)
    monkeypatch.setattr(clients, "analizar", f.analizar)
    monkeypatch.setattr(clients, "resultado", f.resultado_de)
    return f


@pytest.fixture
def client(falsos):
    from app.db import Base, engine
    from app.main import app
    Base.metadata.drop_all(engine)
    with TestClient(app) as c:
        yield c
