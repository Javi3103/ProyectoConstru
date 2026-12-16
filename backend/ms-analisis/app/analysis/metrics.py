"""Cálculo de métricas y puntaje (RN-04, RN-05, RF-06, RF-07, RF-08).

Funciones puras y deterministas: el mismo texto y la misma duración dan siempre el mismo resultado
(observación de diseño del componente ServicioAnalisis).
"""
from __future__ import annotations

import math
import re
import unicodedata
from dataclasses import dataclass, field

WORD_RE = re.compile(r"\w+", re.UNICODE)

# Pesos de la rúbrica (RN-05)
PESO_FLUIDEZ = 0.30
PESO_RITMO = 0.25
PESO_CONTENIDO = 0.30
PESO_DURACION = 0.15


def normalizar_token(token: str) -> str:
    """Minúsculas y sin tildes: 'Está' -> 'esta'."""
    sin_tildes = unicodedata.normalize("NFD", token.lower())
    return "".join(c for c in sin_tildes if unicodedata.category(c) != "Mn")


def tokens(texto: str) -> list[str]:
    return [normalizar_token(m.group()) for m in WORD_RE.finditer(texto or "")]


def secuencia(frase: str) -> list[str]:
    return tokens(frase)


@dataclass
class Deteccion:
    inicio: int          # índice del primer token
    largo: int           # cantidad de tokens
    muletilla: str       # forma normalizada, p. ej. "o sea"


def detectar_muletillas(toks: list[str], muletillas: list[str]) -> list[Deteccion]:
    """Busca las muletillas (frases de una o más palabras) sin solaparse, la más larga primero."""
    seqs = sorted({tuple(secuencia(m)) for m in muletillas if secuencia(m)}, key=len, reverse=True)
    encontradas: list[Deteccion] = []
    i = 0
    while i < len(toks):
        for s in seqs:
            if tuple(toks[i:i + len(s)]) == s:
                encontradas.append(Deteccion(i, len(s), " ".join(s)))
                i += len(s)
                break
        else:
            i += 1
    return encontradas


def _token_coincide(token: str, concepto: str) -> bool:
    # coincidencia exacta o por raíz para plurales y derivaciones simples (microservicio/microservicios)
    return token == concepto or (len(concepto) >= 4 and token.startswith(concepto))


def concepto_presente(toks: list[str], concepto: str) -> bool:
    seq = secuencia(concepto)
    if not seq:
        return False
    n = len(seq)
    for i in range(len(toks) - n + 1):
        if all(_token_coincide(toks[i + k], seq[k]) for k in range(n)):
            return True
    return False


# ------------------------------------------------------------------ notas 0–100 (tabla de la rúbrica)

def nota_fluidez(muletillas_por_min: float) -> int:
    if muletillas_por_min <= 2:
        return 100
    if muletillas_por_min <= 4:
        return 75
    if muletillas_por_min <= 6:
        return 50
    return 25


def nota_ritmo(ppm: float) -> int:
    if 120 <= ppm <= 160:
        return 100
    if 100 <= ppm < 120 or 160 < ppm <= 180:
        return 70
    return 40


def nota_duracion(duracion_seg: float, tiempo_min: int, tiempo_max: int) -> int:
    return 100 if tiempo_min <= duracion_seg <= tiempo_max else 60


def redondear(x: float) -> int:
    """Redondeo al entero más cercano (0,5 hacia arriba), no el redondeo bancario de Python."""
    return int(math.floor(x + 0.5))


def puntaje_general(fluidez: float, ritmo: float, contenido: float, duracion: float) -> int:
    return redondear(PESO_FLUIDEZ * fluidez + PESO_RITMO * ritmo + PESO_CONTENIDO * contenido
                     + PESO_DURACION * duracion)


# ------------------------------------------------------------------ análisis completo

class TranscripcionVacia(ValueError):
    """RN-04: si la transcripción llega vacía no se calculan métricas."""


@dataclass
class Resultado:
    total_palabras: int
    total_muletillas: int
    muletillas_por_min: float
    palabras_por_min: float
    cobertura_conceptos: float
    nota_fluidez: int
    nota_ritmo: int
    nota_contenido: float
    nota_duracion: int
    puntaje_general: int
    conteo_muletillas: dict[str, int] = field(default_factory=dict)
    conceptos_encontrados: list[str] = field(default_factory=list)
    conceptos_faltantes: list[str] = field(default_factory=list)


def analizar(transcripcion: str, duracion_seg: float, conceptos: list[str], muletillas: list[str],
             tiempo_min: int = 60, tiempo_max: int = 120) -> Resultado:
    if duracion_seg < 10:
        raise ValueError("La respuesta debe durar al menos 10 segundos (RN-03).")
    toks = tokens(transcripcion)
    if not toks:
        raise TranscripcionVacia("La transcripción llegó vacía.")

    minutos = duracion_seg / 60.0
    detecciones = detectar_muletillas(toks, muletillas)
    conteo: dict[str, int] = {}
    for d in detecciones:
        conteo[d.muletilla] = conteo.get(d.muletilla, 0) + 1

    total_muletillas = len(detecciones)
    mpm = total_muletillas / minutos
    ppm = len(toks) / minutos

    encontrados = [c for c in conceptos if concepto_presente(toks, c)]
    faltantes = [c for c in conceptos if c not in encontrados]
    cobertura = (100.0 * len(encontrados) / len(conceptos)) if conceptos else 0.0

    nf = nota_fluidez(mpm)
    nr = nota_ritmo(ppm)
    nc = round(cobertura, 2)
    nd = nota_duracion(duracion_seg, tiempo_min, tiempo_max)

    return Resultado(
        total_palabras=len(toks),
        total_muletillas=total_muletillas,
        muletillas_por_min=round(mpm, 2),
        palabras_por_min=round(ppm, 1),
        cobertura_conceptos=round(cobertura, 2),
        nota_fluidez=nf,
        nota_ritmo=nr,
        nota_contenido=nc,
        nota_duracion=nd,
        puntaje_general=puntaje_general(nf, nr, nc, nd),
        conteo_muletillas=conteo,
        conceptos_encontrados=encontrados,
        conceptos_faltantes=faltantes,
    )


def segmentar(transcripcion: str, muletillas: list[str]) -> list[dict]:
    """Divide el texto original en segmentos para resaltar las muletillas en el reporte (RF-09)."""
    matches = list(WORD_RE.finditer(transcripcion or ""))
    toks = [normalizar_token(m.group()) for m in matches]
    segmentos: list[dict] = []
    pos = 0
    for d in detectar_muletillas(toks, muletillas):
        inicio = matches[d.inicio].start()
        fin = matches[d.inicio + d.largo - 1].end()
        if inicio > pos:
            segmentos.append({"texto": transcripcion[pos:inicio], "muletilla": False})
        segmentos.append({"texto": transcripcion[inicio:fin], "muletilla": True})
        pos = fin
    if pos < len(transcripcion or ""):
        segmentos.append({"texto": transcripcion[pos:], "muletilla": False})
    return segmentos
