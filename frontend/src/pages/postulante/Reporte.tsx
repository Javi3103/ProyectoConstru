import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Minus } from 'lucide-react'
import { api } from '../../lib/api'
import { fmtDuracion, fmtFecha, fmtNum } from '../../lib/format'
import { colorPuntaje } from '../../components/Practica'
import { Aviso, Boton, Cargando, Estado, Metrica, Tarjeta, cx, mensajeDe, useApi } from '../../components/ui'
import type { Practica, Reporte as TReporte, Resultado } from '../../types'

const CRITERIOS: { clave: 'fluidez' | 'ritmo' | 'contenido' | 'duracion'; nombre: string; nota: (r: Resultado) => number; detalle: (r: Resultado) => string }[] = [
  { clave: 'fluidez', nombre: 'Fluidez', nota: (r) => r.nota_fluidez, detalle: (r) => `${fmtNum(r.muletillas_por_min)} muletillas por minuto` },
  { clave: 'ritmo', nombre: 'Ritmo', nota: (r) => r.nota_ritmo, detalle: (r) => `${fmtNum(r.palabras_por_min, 0)} palabras por minuto` },
  { clave: 'contenido', nombre: 'Contenido', nota: (r) => r.nota_contenido, detalle: (r) => `${fmtNum(r.cobertura_conceptos, 0)} % de los conceptos clave` },
  { clave: 'duracion', nombre: 'Duración', nota: (r) => r.nota_duracion, detalle: (r) => `${fmtDuracion(r.duracion_seg)} (recomendado ${fmtDuracion(r.tiempo_min_seg)} a ${fmtDuracion(r.tiempo_max_seg)})` },
]

export default function Reporte() {
  const { id } = useParams()
  const practica = useApi<Practica>(`/api/practicas/${id}`)
  const analizada = practica.data?.estado === 'analizada'
  const reporte = useApi<TReporte>(analizada ? `/api/practicas/${id}/reporte` : null)

  return (
    <>
      <Link to="/historial" className="mb-4 inline-flex min-h-11 items-center gap-1.5 font-semibold text-petroleo hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Historial
      </Link>
      {practica.cargando ? <Cargando /> : practica.error ? <Aviso>{practica.error}</Aviso> : practica.data && (
        !analizada ? <SinReporte practica={practica.data} onCambio={practica.setData} />
          : reporte.cargando ? <Cargando texto="Cargando el reporte…" />
          : reporte.error ? <Aviso>{reporte.error}</Aviso>
          : reporte.data && <VistaReporte practica={reporte.data.practica} r={reporte.data.resultado} />
      )}
    </>
  )
}

function SinReporte({ practica, onCambio }: { practica: Practica; onCambio: (p: Practica) => void }) {
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function reintentar() {
    setCargando(true); setError(null)
    try { onCambio(await api<Practica>(`/api/practicas/${practica.id_practica}/reintentar`, { method: 'POST' })) }
    catch (e) { setError(mensajeDe(e)) }
    finally { setCargando(false) }
  }
  const textos: Record<string, string> = {
    grabando: 'Esta práctica no se llegó a enviar, así que no tiene reporte.',
    pendiente_analisis: 'El análisis no se completó. Puedes reintentarlo durante las 24 horas siguientes a la grabación.',
    fallida: 'El análisis falló y el audio ya se eliminó. Inicia una nueva práctica.',
  }
  return (
    <Tarjeta className="max-w-3xl">
      <Estado estado={practica.estado} />
      <h1 className="mt-3 text-2xl font-bold">{practica.enunciado_pregunta}</h1>
      <p className="mt-3 text-suave">{practica.mensaje ?? textos[practica.estado]}</p>
      {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
      <div className="mt-6 flex flex-wrap gap-2">
        {practica.estado === 'pendiente_analisis' && <Boton onClick={reintentar} cargando={cargando}>Reintentar análisis</Boton>}
        <Link to="/practicar" className="inline-flex min-h-11 items-center rounded-lg border border-linea bg-superficie px-4 font-semibold hover:border-tinta/40">Nueva práctica</Link>
      </div>
    </Tarjeta>
  )
}

function VistaReporte({ practica, r }: { practica: Practica; r: Resultado }) {
  return (
    <div className="space-y-6">
      <header className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="text-sm text-suave">{practica.tipo_nombre} · {fmtFecha(r.fecha_analisis)}</p>
          <h1 className="mt-2 text-[26px] font-bold leading-snug sm:text-[30px]">{practica.enunciado_pregunta}</h1>
        </div>
        <div className="flex items-baseline gap-1">
          <span className={cx('num font-titulo text-[88px] font-extrabold leading-[0.85]', colorPuntaje(r.puntaje_general))}>{r.puntaje_general}</span>
          <span className="font-titulo text-2xl font-bold text-suave">/100</span>
        </div>
      </header>

      <Tarjeta>
        <h2 className="text-lg font-bold">Cómo se calculó</h2>
        <ul className="mt-4 grid gap-5 sm:grid-cols-2">
          {CRITERIOS.map((c) => {
            const nota = c.nota(r)
            const peso = Math.round((r.pesos[c.clave] ?? 0) * 100)
            return (
              <li key={c.clave}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{c.nombre} <span className="font-normal text-suave">· {peso} %</span></span>
                  <span className="num font-titulo text-lg font-bold">{fmtNum(nota, 0)}</span>
                </div>
                <div className="mt-1.5 h-2.5 rounded-full bg-lienzo" role="meter" aria-valuenow={nota} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.nombre}: ${fmtNum(nota, 0)} de 100`}>
                  <div className={cx('h-full rounded-full', nota >= 75 ? 'bg-exito' : nota >= 50 ? 'bg-resaltador' : 'bg-peligro')} style={{ width: `${Math.max(2, nota)}%` }} />
                </div>
                <p className="mt-1 text-sm text-suave">{c.detalle(r)}</p>
              </li>
            )
          })}
        </ul>
      </Tarjeta>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Tarjeta>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">Tu respuesta</h2>
            <p className="text-sm text-suave"><span className="marcador text-tinta">resaltado</span> = muletilla</p>
          </div>
          <p className="mt-4 max-w-[68ch] whitespace-pre-wrap text-[17px] leading-[1.8]">
            {r.segmentos.length
              ? r.segmentos.map((s, i) => s.muletilla ? <mark key={i} className="marcador text-tinta">{s.texto}</mark> : <span key={i}>{s.texto}</span>)
              : r.transcripcion}
          </p>
          <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-linea pt-4 text-sm">
            <div><dt className="text-suave">Palabras</dt><dd className="num font-titulo text-xl font-bold">{r.total_palabras}</dd></div>
            <div><dt className="text-suave">Muletillas</dt><dd className="num font-titulo text-xl font-bold">{r.total_muletillas}</dd></div>
            <div><dt className="text-suave">Duración</dt><dd className="num font-titulo text-xl font-bold">{fmtDuracion(r.duracion_seg)}</dd></div>
          </dl>
        </Tarjeta>

        <div className="space-y-6">
          <Tarjeta>
            <h2 className="text-lg font-bold">Conceptos clave</h2>
            <ul className="mt-3 space-y-2">
              {r.conceptos_encontrados.map((c) => (
                <li key={c} className="flex items-center gap-2"><Check className="size-4 shrink-0 text-exito" aria-label="Mencionado" /> {c}</li>
              ))}
              {r.conceptos_faltantes.map((c) => (
                <li key={c} className="flex items-center gap-2 text-suave"><Minus className="size-4 shrink-0" aria-label="No mencionado" /> {c}</li>
              ))}
            </ul>
          </Tarjeta>
          {r.muletillas.length > 0 && (
            <Tarjeta>
              <h2 className="text-lg font-bold">Muletillas que más usaste</h2>
              <ul className="mt-3 space-y-1.5">
                {r.muletillas.map((m) => (
                  <li key={m.muletilla} className="flex items-center justify-between gap-3">
                    <span className="marcador text-tinta">{m.muletilla}</span>
                    <span className="num font-semibold">{m.cantidad} {m.cantidad === 1 ? 'vez' : 'veces'}</span>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
        </div>
      </div>

      {r.recomendaciones.length > 0 && (
        <Tarjeta>
          <h2 className="text-lg font-bold">Qué mejorar la próxima vez</h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {r.recomendaciones.map((rec, i) => (
              <li key={i} className="border-l-4 border-petroleo pl-4">
                <p className="text-sm font-semibold capitalize text-petroleo-oscuro">{CRITERIOS.find((c) => c.clave === rec.criterio)?.nombre ?? rec.criterio}</p>
                <p className="mt-1">{rec.texto}</p>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Metrica etiqueta="Nervios antes" valor={practica.nerviosismo_antes ?? '—'} detalle="Escala de 1 a 5" />
        <Metrica etiqueta="Nervios después" valor={practica.nerviosismo_despues ?? '—'} detalle="Escala de 1 a 5" />
      </div>
    </div>
  )
}
