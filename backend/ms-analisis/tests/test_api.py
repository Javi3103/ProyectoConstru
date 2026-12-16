"""Endpoints de ms-analisis: análisis interno (RF-05 a RF-10) y catálogo de muletillas (ADMINISTRADOR)."""
import json
import uuid

import pytest

from app import main, service
from app.transcripcion import ErrorTranscripcion, ProveedorMock, ProveedorOpenAICompatible, obtener_proveedor
from app.config import Settings
from tests.conftest import INTERNA, token

TEXTO = ("Bueno, este, una API REST usa HTTP y recursos. O sea, los verbos GET y POST "
         "trabajan con JSON y el servidor no guarda estado.")


def analizar(client, id_practica=None, **extra):
    datos = {"id_practica": str(id_practica or uuid.uuid4()), "duracion_seg": "30", "tiempo_min_seg": "20",
             "tiempo_max_seg": "60", "conceptos": json.dumps(["http", "json", "recursos", "verbos", "cache"]),
             "texto_simulado": TEXTO}
    datos.update(extra)
    return client.post("/internal/analizar", headers=INTERNA, data=datos,
                       files={"audio": ("r.webm", b"audio", "audio/webm")})


def test_health(client):
    assert client.get("/health").json() == {"status": "UP"}


def test_analiza_y_guarda_el_resultado(client):
    id_p = uuid.uuid4()
    r = analizar(client, id_p)
    assert r.status_code == 200
    res = r.json()
    assert res["total_muletillas"] == 3                    # bueno, este, o sea
    assert set(res["conceptos_encontrados"]) == {"http", "json", "recursos", "verbos"}
    assert res["conceptos_faltantes"] == ["cache"]
    assert len(res["recomendaciones"]) >= 2                 # RF-10
    assert any(s["muletilla"] for s in res["segmentos"])    # RF-09: muletillas resaltadas
    assert 0 <= res["puntaje_general"] <= 100

    # idempotente: un reintento devuelve el mismo resultado
    assert analizar(client, id_p).json()["id_resultado"] == res["id_resultado"]
    consultado = client.get(f"/internal/resultados/{id_p}", headers=INTERNA)
    assert consultado.status_code == 200 and consultado.json()["id_resultado"] == res["id_resultado"]


def test_rutas_internas_exigen_la_clave(client):
    assert analizar(client).status_code == 200
    r = client.post("/internal/analizar", data={}, files={"audio": ("a", b"x", "audio/webm")})
    assert r.status_code == 401
    assert client.get(f"/internal/resultados/{uuid.uuid4()}", headers={"X-Internal-Key": "mala"}).status_code == 401
    # un JWT, aunque sea de administrador, no sirve para las rutas internas
    assert client.get(f"/internal/resultados/{uuid.uuid4()}", headers=token("ADMINISTRADOR")).status_code == 401


def test_resultado_inexistente(client):
    assert client.get(f"/internal/resultados/{uuid.uuid4()}", headers=INTERNA).status_code == 404


def test_validaciones_del_analisis(client):
    assert analizar(client, conceptos="no es json").status_code == 400
    assert analizar(client, conceptos=json.dumps([1, 2])).status_code == 400
    r = analizar(client, duracion_seg="5")                  # RN-03: menos de 10 s no se analiza
    assert r.status_code == 400 and "duracion_seg" in r.json()["campos"]


def test_transcripcion_vacia_deja_la_practica_pendiente(client):
    r = analizar(client, texto_simulado="   ")
    assert r.status_code == 422 and r.json()["error"] == "transcripcion_vacia"


def test_falla_del_proveedor_externo(client, monkeypatch):
    class Caido:
        def transcribir(self, *a, **k):
            raise ErrorTranscripcion("timeout")

    monkeypatch.setattr(service, "obtener_proveedor", lambda: Caido())
    r = analizar(client)
    assert r.status_code == 502 and r.json()["error"] == "servicio_transcripcion_no_disponible"


def test_catalogo_de_muletillas_solo_para_el_administrador(client):
    admin = token("ADMINISTRADOR")
    lista = client.get("/api/analisis/muletillas", headers=admin)
    assert lista.status_code == 200 and any(m["palabra"] == "o sea" for m in lista.json())

    nueva = client.post("/api/analisis/muletillas", headers=admin, json={"palabra": "  Tipo   Que "})
    assert nueva.status_code == 201 and nueva.json()["palabra"] == "tipo que"
    assert client.post("/api/analisis/muletillas", headers=admin, json={"palabra": "tipo que"}).status_code == 409

    id_m = nueva.json()["id_muletilla"]
    r = client.patch(f"/api/analisis/muletillas/{id_m}", headers=admin, json={"activa": False})
    assert r.status_code == 200 and r.json()["activa"] is False
    assert client.patch(f"/api/analisis/muletillas/{uuid.uuid4()}", headers=admin,
                        json={"activa": True}).status_code == 404
    assert client.post("/api/analisis/muletillas", headers=admin, json={"palabra": ""}).status_code == 400

    for rol in ("POSTULANTE", "RECLUTADOR"):
        r = client.get("/api/analisis/muletillas", headers=token(rol))
        assert r.status_code == 403 and r.json()["error"] == "Acceso denegado"


@pytest.mark.parametrize("cabecera, esperado", [
    ({}, 401),
    ({"Authorization": "Basic x"}, 401),
    ({"Authorization": "Bearer basura"}, 401),
])
def test_sin_token_valido(client, cabecera, esperado):
    assert client.get("/api/analisis/muletillas", headers=cabecera).status_code == esperado


def test_token_vencido_de_otra_clave_o_con_clave_temporal(client):
    assert client.get("/api/analisis/muletillas", headers=token("ADMINISTRADOR", exp=-10)).status_code == 401
    assert client.get("/api/analisis/muletillas",
                      headers=token("ADMINISTRADOR", secreto="otra-clave-de-mas-de-32-caracteres-xx")).status_code == 401
    assert client.get("/api/analisis/muletillas", headers=token("ADMINISTRADOR", mcp=True)).status_code == 403


def test_una_muletilla_desactivada_ya_no_se_cuenta(client):
    admin = token("ADMINISTRADOR")
    este = next(m for m in client.get("/api/analisis/muletillas", headers=admin).json() if m["palabra"] == "este")
    client.patch(f"/api/analisis/muletillas/{este['id_muletilla']}", headers=admin, json={"activa": False})
    assert analizar(client).json()["total_muletillas"] == 2


def test_eleccion_del_proveedor(monkeypatch):
    """RNF-09: el proveedor se elige por configuración, sin tocar el resto del servicio."""
    from app import transcripcion
    monkeypatch.setattr(transcripcion, "get_settings", lambda: Settings(jwt_secret="x", internal_api_key="y"))
    assert isinstance(obtener_proveedor(), ProveedorMock)
    monkeypatch.setattr(transcripcion, "get_settings", lambda: Settings(
        jwt_secret="x", internal_api_key="y", transcripcion_provider="openai_compatible", transcripcion_api_key="k"))
    assert isinstance(obtener_proveedor(), ProveedorOpenAICompatible)
    assert ProveedorMock().transcribir(b"", "a", "audio/webm", None) == ProveedorMock.TEXTO_POR_DEFECTO


def test_openai_compatible(monkeypatch):
    import httpx
    from app import transcripcion
    p = ProveedorOpenAICompatible(Settings(jwt_secret="x", internal_api_key="y", transcripcion_api_key="k",
                                           transcripcion_base_url="http://whisper/v1/"))
    assert p.url == "http://whisper/v1/audio/transcriptions"

    class R:
        def __init__(self, status, text):
            self.status_code, self.text = status, text

    monkeypatch.setattr(transcripcion.httpx, "post", lambda *a, **k: R(200, " hola, eh, mundo "))
    assert p.transcribir(b"x", "a.webm", "audio/webm", None) == "hola, eh, mundo"
    monkeypatch.setattr(transcripcion.httpx, "post", lambda *a, **k: R(500, "error"))
    with pytest.raises(ErrorTranscripcion):
        p.transcribir(b"x", "a.webm", "audio/webm", None)

    def caido(*a, **k):
        raise httpx.ConnectError("sin red")

    monkeypatch.setattr(transcripcion.httpx, "post", caido)
    with pytest.raises(ErrorTranscripcion):
        p.transcribir(b"x", "a.webm", "audio/webm", None)
    with pytest.raises(RuntimeError):
        ProveedorOpenAICompatible(Settings(jwt_secret="x", internal_api_key="y"))


def test_lifespan_no_duplica_el_catalogo(client):
    from app.db import SessionLocal
    from app.models import Muletilla
    with SessionLocal() as db:
        antes = db.query(Muletilla).count()
    with __import__("fastapi.testclient", fromlist=["TestClient"]).TestClient(main.app):
        pass
    with SessionLocal() as db:
        assert db.query(Muletilla).count() == antes


def test_el_transcriptor_recibe_el_catalogo_activo(client, monkeypatch):
    recibido = {}

    class Espia:
        def transcribir(self, audio, nombre, content_type, texto_simulado, muletillas=None):
            recibido["muletillas"] = muletillas
            return "digamos que uso contenedores, digamos, para desplegar"

    monkeypatch.setattr(service, "obtener_proveedor", lambda: Espia())
    admin = token("ADMINISTRADOR")
    nueva = client.post("/api/analisis/muletillas", headers=admin, json={"palabra": "digamos"}).json()
    r = analizar(client)
    assert "digamos" in recibido["muletillas"] and r.json()["total_muletillas"] == 2

    client.patch(f"/api/analisis/muletillas/{nueva['id_muletilla']}", headers=admin, json={"activa": False})
    analizar(client)
    assert "digamos" not in recibido["muletillas"]                # desactivada: ya no se envía


def test_prompt_de_whisper_con_el_catalogo(monkeypatch):
    from app import transcripcion
    p = ProveedorOpenAICompatible(Settings(jwt_secret="x", internal_api_key="y", transcripcion_api_key="k"))
    enviado = {}

    class R:
        status_code, text = 200, "hola"

    def post(url, headers, data, files, timeout):
        enviado.update(data)
        return R()

    monkeypatch.setattr(transcripcion.httpx, "post", post)
    p.transcribir(b"x", "a.webm", "audio/webm", None, muletillas=["eh", "digamos"])
    assert enviado["prompt"] == "Eh, digamos."
