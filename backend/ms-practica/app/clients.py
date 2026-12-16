"""Clientes HTTP hacia ms-banco y ms-analisis (llamadas internas con X-Internal-Key)."""
from __future__ import annotations

import json
import uuid

import httpx

from .config import get_settings


class ServicioNoDisponible(Exception):
    pass


class SinPreguntas(Exception):
    pass


class AnalisisPendiente(Exception):
    """El análisis no se pudo completar ahora (transcripción vacía o servicio externo caído)."""

    def __init__(self, motivo: str):
        super().__init__(motivo)
        self.motivo = motivo


def _headers() -> dict[str, str]:
    return {"X-Internal-Key": get_settings().internal_api_key}


def pregunta_aleatoria(id_tipo: uuid.UUID) -> dict:
    s = get_settings()
    try:
        r = httpx.get(f"{s.banco_url}/internal/preguntas/aleatoria", params={"tipo": str(id_tipo)},
                      headers=_headers(), timeout=10)
    except httpx.HTTPError as e:
        raise ServicioNoDisponible("ms-banco no disponible") from e
    if r.status_code == 404:
        raise SinPreguntas(r.json().get("error", "No hay preguntas disponibles para este tipo."))
    if r.status_code == 400:
        raise SinPreguntas("Tipo de entrevista inválido.")
    if r.status_code >= 400:
        raise ServicioNoDisponible(f"ms-banco respondió {r.status_code}")
    return r.json()


def pregunta_elegida(id_pregunta: uuid.UUID) -> dict:
    """Pregunta que el postulante eligió al buscar por tema: debe existir y estar activa."""
    s = get_settings()
    try:
        r = httpx.get(f"{s.banco_url}/internal/preguntas/{id_pregunta}", headers=_headers(), timeout=10)
    except httpx.HTTPError as e:
        raise ServicioNoDisponible("ms-banco no disponible") from e
    if r.status_code == 404:
        raise SinPreguntas("La pregunta ya no está disponible. Elige otra.")
    if r.status_code >= 400:
        raise ServicioNoDisponible(f"ms-banco respondió {r.status_code}")
    q = r.json()
    if q.get("estado") != "activa":
        raise SinPreguntas("La pregunta ya no está disponible. Elige otra.")
    return q


def pregunta(id_pregunta: uuid.UUID) -> dict:
    s = get_settings()
    try:
        r = httpx.get(f"{s.banco_url}/internal/preguntas/{id_pregunta}", headers=_headers(), timeout=10)
        r.raise_for_status()
    except httpx.HTTPError as e:
        raise ServicioNoDisponible("ms-banco no disponible") from e
    return r.json()


def analizar(*, id_practica: uuid.UUID, audio: bytes, content_type: str, duracion_seg: int,
             conceptos: list[str], tiempo_min: int, tiempo_max: int, texto_simulado: str | None) -> dict:
    s = get_settings()
    data = {
        "id_practica": str(id_practica),
        "duracion_seg": str(duracion_seg),
        "tiempo_min_seg": str(tiempo_min),
        "tiempo_max_seg": str(tiempo_max),
        "conceptos": json.dumps(conceptos, ensure_ascii=False),
    }
    if texto_simulado is not None:
        data["texto_simulado"] = texto_simulado
    try:
        r = httpx.post(f"{s.analisis_url}/internal/analizar", headers=_headers(), data=data,
                       files={"audio": (f"{id_practica}.audio", audio, content_type)},
                       timeout=s.timeout_analisis_seg)
    except httpx.TimeoutException as e:
        raise AnalisisPendiente("El servicio de análisis no respondió a tiempo.") from e
    except httpx.HTTPError as e:
        raise AnalisisPendiente("El servicio de análisis no está disponible.") from e
    if r.status_code == 422:
        raise AnalisisPendiente("La transcripción llegó vacía.")
    if r.status_code >= 400:
        raise AnalisisPendiente(f"El análisis falló ({r.status_code}).")
    return r.json()


def resultado(id_practica: uuid.UUID) -> dict | None:
    s = get_settings()
    try:
        r = httpx.get(f"{s.analisis_url}/internal/resultados/{id_practica}", headers=_headers(), timeout=10)
    except httpx.HTTPError as e:
        raise ServicioNoDisponible("ms-analisis no disponible") from e
    if r.status_code == 404:
        return None
    if r.status_code >= 400:
        raise ServicioNoDisponible(f"ms-analisis respondió {r.status_code}")
    return r.json()
