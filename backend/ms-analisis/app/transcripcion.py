"""AdaptadorTranscripcion: única pieza que habla con el servicio externo de transcripción (RNF-09).

Para cambiar de proveedor se agrega una clase con el método `transcribir` y se registra en `obtener_proveedor`.
"""
from __future__ import annotations

import base64
import logging
from typing import Protocol

import httpx

from .config import Settings, get_settings

log = logging.getLogger("transcripcion")


# Se usan si el catálogo está vacío; normalmente la lista llega desde las muletillas activas del catálogo.
MULETILLAS_POR_DEFECTO = ["eh", "ehm", "este", "o sea", "bueno", "pues", "tipo"]
MAX_MULETILLAS_EN_INSTRUCCION = 40   # el prompt de Whisper admite poco texto


def lista_muletillas(muletillas: list[str] | None) -> str:
    """'eh, ehm, este, o sea': las muletillas que el transcriptor debe conservar tal como se dijeron."""
    vistas: list[str] = []
    for m in muletillas or MULETILLAS_POR_DEFECTO:
        m = " ".join(m.lower().split())
        if m and m not in vistas:
            vistas.append(m)
    return ", ".join(vistas[:MAX_MULETILLAS_EN_INSTRUCCION])


class ErrorTranscripcion(Exception):
    """El servicio externo falló o no respondió a tiempo: la práctica queda pendiente de análisis."""


class ProveedorTranscripcion(Protocol):
    def transcribir(self, audio: bytes, nombre: str, content_type: str, texto_simulado: str | None,
                    muletillas: list[str] | None = None) -> str: ...


class ProveedorMock:
    """Para desarrollo y pruebas: no llama a ningún servicio. Usa `texto_simulado` si se envía."""

    TEXTO_POR_DEFECTO = (
        "Bueno, en mi último proyecto trabajamos con microservicios y, eh, para la escalabilidad horizontal "
        "usamos contenedores y un balanceador de carga. O sea, cada servicio tenía su propia base de datos "
        "y agregamos cache para las consultas más frecuentes. Este, al final logramos atender el doble de "
        "usuarios sin aumentar el tiempo de respuesta."
    )

    def transcribir(self, audio: bytes, nombre: str, content_type: str, texto_simulado: str | None,
                    muletillas: list[str] | None = None) -> str:
        return texto_simulado if texto_simulado is not None else self.TEXTO_POR_DEFECTO


class ProveedorOpenAICompatible:
    """Cualquier API compatible con /audio/transcriptions (OpenAI Whisper, Groq, servidores Whisper locales)."""

    def __init__(self, s: Settings):
        if not s.transcripcion_api_key:
            raise RuntimeError("Falta TRANSCRIPCION_API_KEY para el proveedor openai_compatible")
        self.url = s.transcripcion_base_url.rstrip("/") + "/audio/transcriptions"
        self.api_key = s.transcripcion_api_key
        self.modelo = s.transcripcion_model
        self.timeout = s.transcripcion_timeout_seg

    def transcribir(self, audio: bytes, nombre: str, content_type: str, texto_simulado: str | None,
                    muletillas: list[str] | None = None) -> str:
        try:
            r = httpx.post(
                self.url,
                headers={"Authorization": f"Bearer {self.api_key}"},
                data={"model": self.modelo, "language": "es", "response_format": "text",
                      # transcripción literal: pedir que conserve las muletillas (acción de mejora de recuperación)
                      "prompt": lista_muletillas(muletillas).capitalize() + "."},
                files={"file": (nombre, audio, content_type)},
                timeout=self.timeout,
            )
        except httpx.HTTPError as e:
            raise ErrorTranscripcion(f"Servicio de transcripción no disponible: {e}") from e
        if r.status_code >= 400:
            log.warning("Proveedor de transcripción respondió %s: %s", r.status_code, r.text[:300])
            raise ErrorTranscripcion(f"El servicio de transcripción respondió {r.status_code}")
        return r.text.strip()


class ProveedorGemini:
    """Google Gemini (API generateContent): recibe el audio en base64 y devuelve la transcripción literal."""

    URL = "https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent"
    INSTRUCCION = (
        "Transcribe literalmente este audio en español. Escribe exactamente lo que dice la persona, "
        "incluidas las muletillas y vacilaciones ({muletillas}) y las repeticiones. "
        "No corrijas, no resumas, no agregues comentarios ni marcas de tiempo. "
        "Si no se escucha ninguna voz, responde con un texto vacío."
    )

    def __init__(self, s: Settings):
        if not s.transcripcion_api_key:
            raise RuntimeError("Falta TRANSCRIPCION_API_KEY para el proveedor gemini")
        self.api_key = s.transcripcion_api_key
        self.modelo = s.transcripcion_model
        self.timeout = s.transcripcion_timeout_seg

    def transcribir(self, audio: bytes, nombre: str, content_type: str, texto_simulado: str | None,
                    muletillas: list[str] | None = None) -> str:
        # El navegador graba normalmente audio/webm;codecs=opus: se envía solo el tipo base
        mime = (content_type or "audio/webm").split(";")[0].strip()
        if not mime.startswith("audio/"):
            mime = "audio/webm"
        cuerpo = {
            "contents": [{"parts": [
                {"text": self.INSTRUCCION.format(muletillas=lista_muletillas(muletillas))},
                {"inline_data": {"mime_type": mime, "data": base64.b64encode(audio).decode("ascii")}},
            ]}],
            "generationConfig": {"temperature": 0},
        }
        try:
            r = httpx.post(self.URL.format(modelo=self.modelo), json=cuerpo,
                           headers={"x-goog-api-key": self.api_key}, timeout=self.timeout)
        except httpx.HTTPError as e:
            raise ErrorTranscripcion(f"Gemini no disponible: {e}") from e
        if r.status_code >= 400:
            log.warning("Gemini respondió %s: %s", r.status_code, r.text[:300])
            raise ErrorTranscripcion(f"Gemini respondió {r.status_code}")
        try:
            partes = r.json()["candidates"][0]["content"]["parts"]
        except (KeyError, IndexError, ValueError):
            # sin candidatos (p. ej. audio sin voz o bloqueado): se trata como transcripción vacía (RN-04)
            return ""
        return "".join(p.get("text", "") for p in partes).strip()


def obtener_proveedor() -> ProveedorTranscripcion:
    s = get_settings()
    if s.transcripcion_provider == "gemini":
        return ProveedorGemini(s)
    if s.transcripcion_provider == "openai_compatible":
        return ProveedorOpenAICompatible(s)
    return ProveedorMock()
