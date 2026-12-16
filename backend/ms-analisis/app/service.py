"""ServicioAnalisis: transcribe, calcula métricas y puntaje, genera recomendaciones y guarda el resultado."""
from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from .analysis import metrics
from .analysis.recomendaciones import generar
from .models import DetalleMuletilla, Muletilla, Recomendacion, ResultadoAnalisis
from .schemas import ResultadoOut
from .transcripcion import obtener_proveedor


def muletillas_activas(db: Session) -> list[Muletilla]:
    return list(db.scalars(select(Muletilla).where(Muletilla.activa.is_(True))))


def resultado_por_practica(db: Session, id_practica: uuid.UUID) -> ResultadoAnalisis | None:
    return db.scalar(select(ResultadoAnalisis).where(ResultadoAnalisis.id_practica == id_practica))


def analizar(db: Session, *, id_practica: uuid.UUID, audio: bytes, nombre: str, content_type: str,
             duracion_seg: int, conceptos: list[str], tiempo_min: int, tiempo_max: int,
             texto_simulado: str | None) -> ResultadoAnalisis:
    existente = resultado_por_practica(db, id_practica)
    if existente is not None:  # idempotente: un reintento no duplica el resultado
        return existente

    # El catálogo activo se carga antes de transcribir: el transcriptor recibe esas mismas muletillas para
    # conservarlas en el texto, y luego se cuentan con ellas (un cambio del administrador aplica a ambos pasos).
    catalogo = muletillas_activas(db)
    texto = obtener_proveedor().transcribir(audio, nombre, content_type, texto_simulado,
                                            muletillas=[m.palabra for m in catalogo])
    r = metrics.analizar(texto, duracion_seg, conceptos, [m.palabra for m in catalogo], tiempo_min, tiempo_max)

    res = ResultadoAnalisis(
        id_practica=id_practica, transcripcion=texto, duracion_seg=duracion_seg,
        total_palabras=r.total_palabras, total_muletillas=r.total_muletillas,
        muletillas_por_min=r.muletillas_por_min, palabras_por_min=r.palabras_por_min,
        cobertura_conceptos=r.cobertura_conceptos, nota_fluidez=r.nota_fluidez, nota_ritmo=r.nota_ritmo,
        nota_contenido=r.nota_contenido, nota_duracion=r.nota_duracion, puntaje_general=r.puntaje_general,
        conceptos_encontrados=",".join(r.conceptos_encontrados),
        conceptos_faltantes=",".join(r.conceptos_faltantes),
        tiempo_min_seg=tiempo_min, tiempo_max_seg=tiempo_max,
    )
    por_forma = {" ".join(metrics.secuencia(m.palabra)): m for m in catalogo}
    for forma, cantidad in r.conteo_muletillas.items():
        if forma in por_forma:
            res.detalles.append(DetalleMuletilla(muletilla=por_forma[forma], cantidad=cantidad))
    for criterio, texto_rec in generar(r, duracion_seg, tiempo_min, tiempo_max):
        res.recomendaciones.append(Recomendacion(criterio=criterio, texto=texto_rec))

    db.add(res)
    db.commit()
    db.refresh(res)
    return res


def _lista(valor: str) -> list[str]:
    return [x for x in (valor or "").split(",") if x]


def a_salida(db: Session, res: ResultadoAnalisis) -> ResultadoOut:
    catalogo = [m.palabra for m in muletillas_activas(db)]
    return ResultadoOut(
        id_resultado=res.id_resultado, id_practica=res.id_practica, transcripcion=res.transcripcion,
        segmentos=metrics.segmentar(res.transcripcion, catalogo),
        duracion_seg=res.duracion_seg, tiempo_min_seg=res.tiempo_min_seg, tiempo_max_seg=res.tiempo_max_seg,
        total_palabras=res.total_palabras, total_muletillas=res.total_muletillas,
        muletillas_por_min=float(res.muletillas_por_min), palabras_por_min=float(res.palabras_por_min),
        cobertura_conceptos=float(res.cobertura_conceptos),
        conceptos_encontrados=_lista(res.conceptos_encontrados), conceptos_faltantes=_lista(res.conceptos_faltantes),
        nota_fluidez=float(res.nota_fluidez), nota_ritmo=float(res.nota_ritmo),
        nota_contenido=float(res.nota_contenido), nota_duracion=float(res.nota_duracion),
        puntaje_general=res.puntaje_general,
        pesos={"fluidez": metrics.PESO_FLUIDEZ, "ritmo": metrics.PESO_RITMO,
               "contenido": metrics.PESO_CONTENIDO, "duracion": metrics.PESO_DURACION},
        muletillas=[{"muletilla": d.muletilla.palabra, "cantidad": d.cantidad}
                    for d in sorted(res.detalles, key=lambda d: d.cantidad, reverse=True)],
        recomendaciones=[{"criterio": r.criterio, "texto": r.texto} for r in res.recomendaciones],
        fecha_analisis=res.fecha_analisis,
    )
