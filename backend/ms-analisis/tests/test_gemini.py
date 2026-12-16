import base64

import httpx
import pytest

from app.config import Settings
from app.transcripcion import ErrorTranscripcion, ProveedorGemini


def proveedor() -> ProveedorGemini:
    return ProveedorGemini(Settings(jwt_secret="x", internal_api_key="y", transcripcion_api_key="clave",
                                    transcripcion_model="gemini-3.5-transcribe"))


class Resp:
    def __init__(self, status: int, cuerpo: dict):
        self.status_code = status
        self._cuerpo = cuerpo
        self.text = str(cuerpo)

    def json(self):
        return self._cuerpo


def test_envia_audio_en_base64_y_lee_el_texto(monkeypatch):
    capturado = {}

    def falso_post(url, json, headers, timeout):
        capturado.update(url=url, json=json, headers=headers)
        return Resp(200, {"candidates": [{"content": {"parts": [{"text": " Bueno, eh, uso contenedores. "}]}}]})

    monkeypatch.setattr(httpx, "post", falso_post)
    texto = proveedor().transcribir(b"audio-bytes", "r.webm", "audio/webm;codecs=opus", None)

    assert texto == "Bueno, eh, uso contenedores."
    assert capturado["url"].endswith("/models/gemini-3.5-transcribe:generateContent")
    assert capturado["headers"]["x-goog-api-key"] == "clave"
    inline = capturado["json"]["contents"][0]["parts"][1]["inline_data"]
    assert inline["mime_type"] == "audio/webm"
    assert base64.b64decode(inline["data"]) == b"audio-bytes"


def test_sin_candidatos_es_transcripcion_vacia(monkeypatch):
    monkeypatch.setattr(httpx, "post", lambda *a, **k: Resp(200, {"candidates": []}))
    assert proveedor().transcribir(b"x", "r.webm", "audio/webm", None) == ""


def test_error_http_deja_la_practica_pendiente(monkeypatch):
    monkeypatch.setattr(httpx, "post", lambda *a, **k: Resp(429, {"error": "quota"}))
    with pytest.raises(ErrorTranscripcion):
        proveedor().transcribir(b"x", "r.webm", "audio/webm", None)


def test_requiere_api_key():
    with pytest.raises(RuntimeError):
        ProveedorGemini(Settings(jwt_secret="x", internal_api_key="y", transcripcion_api_key=""))


def test_la_instruccion_usa_las_muletillas_del_catalogo(monkeypatch):
    capturado = {}

    def falso_post(url, json, headers, timeout):
        capturado["texto"] = json["contents"][0]["parts"][0]["text"]
        return Resp(200, {"candidates": [{"content": {"parts": [{"text": "digamos que sí"}]}}]})

    monkeypatch.setattr(httpx, "post", falso_post)
    proveedor().transcribir(b"x", "r.webm", "audio/webm", None, muletillas=["eh", "Digamos", "o  sea", "eh"])
    assert "(eh, digamos, o sea)" in capturado["texto"]           # normalizadas y sin repetir

    proveedor().transcribir(b"x", "r.webm", "audio/webm", None)  # sin catálogo: la lista por defecto
    assert "(eh, ehm, este, o sea, bueno, pues, tipo)" in capturado["texto"]
