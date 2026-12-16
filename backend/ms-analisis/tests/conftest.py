"""Entorno aislado para las pruebas: SQLite temporal y proveedor de transcripción simulado.

Se fija antes de importar la app, así las pruebas nunca tocan la base real ni llaman a Gemini.
"""
import os
import tempfile
import time
import uuid

_tmp = tempfile.mkdtemp(prefix="analisis-test-")
os.environ["DATABASE_URL"] = f"sqlite+pysqlite:///{_tmp}/test.db"
os.environ["JWT_SECRET"] = "secreto-de-pruebas-con-mas-de-32-caracteres-para-hs256"
os.environ["INTERNAL_API_KEY"] = "clave-interna-de-pruebas"
os.environ["TRANSCRIPCION_PROVIDER"] = "mock"

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

INTERNA = {"X-Internal-Key": "clave-interna-de-pruebas"}


def token(rol: str, mcp: bool = False, secreto: str | None = None, exp: int = 3600) -> dict:
    claims = {"iss": "interviewai-auth", "sub": str(uuid.uuid4()), "correo": f"{rol.lower()}@x.com",
              "rol": rol, "mcp": mcp, "exp": int(time.time()) + exp}
    return {"Authorization": "Bearer " + jwt.encode(claims, secreto or os.environ["JWT_SECRET"], algorithm="HS256")}


@pytest.fixture
def client():
    from app.db import Base, engine
    from app.main import app
    Base.metadata.drop_all(engine)
    with TestClient(app) as c:   # el lifespan crea las tablas y el catálogo inicial de muletillas
        yield c
