"""Clientes HTTP internos hacia ms-banco y ms-analisis."""
import uuid

import httpx
import pytest

from app import clients


def respuesta(status: int, json=None):
    return httpx.Response(status, json=json if json is not None else {}, request=httpx.Request("GET", "http://x"))


def test_envia_la_clave_interna(monkeypatch):
    visto = {}

    def get(url, **kw):
        visto.update(kw)
        return respuesta(200, {"id": "1"})

    monkeypatch.setattr(clients.httpx, "get", get)
    assert clients.pregunta_aleatoria(uuid.uuid4()) == {"id": "1"}
    assert visto["headers"]["X-Internal-Key"] == "clave-interna-de-pruebas"


@pytest.mark.parametrize("status, error", [(404, clients.SinPreguntas), (400, clients.SinPreguntas),
                                           (500, clients.ServicioNoDisponible)])
def test_errores_del_banco(monkeypatch, status, error):
    monkeypatch.setattr(clients.httpx, "get", lambda *a, **k: respuesta(status, {"error": "x"}))
    with pytest.raises(error):
        clients.pregunta_aleatoria(uuid.uuid4())


def test_banco_caido(monkeypatch):
    def caido(*a, **k):
        raise httpx.ConnectError("sin red")

    monkeypatch.setattr(clients.httpx, "get", caido)
    with pytest.raises(clients.ServicioNoDisponible):
        clients.pregunta_aleatoria(uuid.uuid4())
    with pytest.raises(clients.ServicioNoDisponible):
        clients.pregunta(uuid.uuid4())
    with pytest.raises(clients.ServicioNoDisponible):
        clients.resultado(uuid.uuid4())


def test_pregunta_y_resultado(monkeypatch):
    monkeypatch.setattr(clients.httpx, "get", lambda *a, **k: respuesta(200, {"ok": 1}))
    assert clients.pregunta(uuid.uuid4()) == {"ok": 1}
    assert clients.resultado(uuid.uuid4()) == {"ok": 1}
    monkeypatch.setattr(clients.httpx, "get", lambda *a, **k: respuesta(404))
    assert clients.resultado(uuid.uuid4()) is None
    monkeypatch.setattr(clients.httpx, "get", lambda *a, **k: respuesta(500))
    with pytest.raises(clients.ServicioNoDisponible):
        clients.resultado(uuid.uuid4())


def analizar():
    return clients.analizar(id_practica=uuid.uuid4(), audio=b"x", content_type="audio/webm", duracion_seg=30,
                            conceptos=["á"], tiempo_min=20, tiempo_max=60, texto_simulado="hola")


def test_analizar(monkeypatch):
    visto = {}

    def post(url, **kw):
        visto.update(kw)
        return respuesta(200, {"puntaje_general": 80})

    monkeypatch.setattr(clients.httpx, "post", post)
    assert analizar() == {"puntaje_general": 80}
    assert visto["data"]["conceptos"] == '["á"]' and visto["data"]["texto_simulado"] == "hola"


@pytest.mark.parametrize("status, motivo", [(422, "vacía"), (502, "502")])
def test_analizar_con_error_queda_pendiente(monkeypatch, status, motivo):
    monkeypatch.setattr(clients.httpx, "post", lambda *a, **k: respuesta(status))
    with pytest.raises(clients.AnalisisPendiente, match=motivo):
        analizar()


@pytest.mark.parametrize("excepcion, motivo", [(httpx.ReadTimeout("t"), "a tiempo"),
                                               (httpx.ConnectError("c"), "no está disponible")])
def test_analizar_sin_respuesta(monkeypatch, excepcion, motivo):
    def falla(*a, **k):
        raise excepcion

    monkeypatch.setattr(clients.httpx, "post", falla)
    with pytest.raises(clients.AnalisisPendiente, match=motivo):
        analizar()
