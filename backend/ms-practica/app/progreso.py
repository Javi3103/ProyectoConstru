"""Cálculo de mejora (RN-10, KPI-01). Funciones puras."""
from __future__ import annotations

from statistics import mean

MIN_PRACTICAS = 6


def porcentaje_mejora(valores: list[float], menor_es_mejor: bool = False) -> float | None:
    """Compara el promedio de las 3 primeras con el de las 3 últimas prácticas (orden cronológico).

    Devuelve None si hay menos de 6 prácticas o si la línea base es 0.
    Para muletillas/min (menor_es_mejor=True) el resultado es el porcentaje de reducción (KPI-01).
    """
    if len(valores) < MIN_PRACTICAS:
        return None
    base = mean(valores[:3])
    final = mean(valores[-3:])
    if base == 0:
        return None
    cambio = (base - final) / base if menor_es_mejor else (final - base) / base
    return round(cambio * 100, 1)


def en_rango_ritmo(ppm_ultimas: list[float]) -> bool:
    """OBJ-03: al menos 2 de las 3 últimas prácticas entre 120 y 160 PPM."""
    return sum(1 for p in ppm_ultimas[-3:] if 120 <= p <= 160) >= 2
