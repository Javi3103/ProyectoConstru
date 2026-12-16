"""Recomendaciones por plantilla (RF-10). Siempre se generan al menos dos.

Es también la contingencia del documento: si en el futuro se usa un servicio de redacción y falla,
estas plantillas siguen funcionando.
"""
from __future__ import annotations

from .metrics import Resultado


def generar(r: Resultado, duracion_seg: float, tiempo_min: int, tiempo_max: int) -> list[tuple[str, str]]:
    """Devuelve una lista de (criterio, texto). criterio ∈ {fluidez, ritmo, contenido, duracion}."""
    recs: list[tuple[str, str]] = []

    if r.nota_fluidez < 100:
        top = sorted(r.conteo_muletillas.items(), key=lambda kv: kv[1], reverse=True)[:3]
        detalle = ", ".join(f"«{m}» ×{n}" for m, n in top)
        recs.append(("fluidez",
                     f"Usaste {r.muletillas_por_min:g} muletillas por minuto ({detalle}). Cuando necesites pensar, "
                     "haz una pausa breve en silencio en lugar de decir una muletilla; la meta es 2 o menos por minuto."))

    if r.nota_ritmo < 100:
        if r.palabras_por_min < 120:
            recs.append(("ritmo",
                         f"Hablaste a {r.palabras_por_min:g} palabras por minuto, un ritmo lento. Prepara 2 o 3 ideas "
                         "principales antes de responder para hablar con más seguridad (meta: 120–160 PPM)."))
        else:
            recs.append(("ritmo",
                         f"Hablaste a {r.palabras_por_min:g} palabras por minuto, un ritmo rápido. Respira entre ideas "
                         "y marca pausas al terminar cada punto (meta: 120–160 PPM)."))

    if r.cobertura_conceptos < 100 and r.conceptos_faltantes:
        faltan = ", ".join(r.conceptos_faltantes[:4])
        recs.append(("contenido",
                     f"Cubriste el {r.cobertura_conceptos:g} % de los conceptos clave. Te faltó mencionar: {faltan}. "
                     "Nombra los conceptos de forma explícita y da un ejemplo concreto."))

    if r.nota_duracion < 100:
        if duracion_seg < tiempo_min:
            recs.append(("duracion",
                         f"Tu respuesta duró {duracion_seg:g} s y se recomiendan entre {tiempo_min} y {tiempo_max} s. "
                         "Desarrolla más: contexto, qué hiciste y qué resultado obtuviste (método STAR)."))
        else:
            recs.append(("duracion",
                         f"Tu respuesta duró {duracion_seg:g} s y se recomiendan entre {tiempo_min} y {tiempo_max} s. "
                         "Resume: empieza por la idea principal y elimina detalles que no aporten."))

    # Completar hasta dos recomendaciones con fortalezas
    if len(recs) < 2:
        notas = {
            "fluidez": r.nota_fluidez, "ritmo": r.nota_ritmo,
            "contenido": r.nota_contenido, "duracion": r.nota_duracion,
        }
        mensajes = {
            "fluidez": "Excelente fluidez: casi no usaste muletillas. Mantén las pausas en silencio.",
            "ritmo": "Tu ritmo al hablar fue adecuado. Sigue practicando para mantenerlo bajo presión.",
            "contenido": "Mencionaste todos los conceptos clave. Para destacar, agrega un ejemplo de tu experiencia.",
            "duracion": "La duración de tu respuesta fue la adecuada. Sigue estructurando tus ideas así.",
        }
        usados = {c for c, _ in recs}
        for criterio, _ in sorted(notas.items(), key=lambda kv: kv[1], reverse=True):
            if len(recs) >= 2:
                break
            if criterio not in usados:
                recs.append((criterio, mensajes[criterio]))
    return recs
