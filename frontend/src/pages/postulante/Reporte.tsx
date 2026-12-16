import { useState } from 'react'
import { Clock, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { fmtCuando, fmtNum, fmtReloj } from '../../lib/format'
import { Aviso, Boton, Cargando, Estado, Metrica, colorPuntaje, mensajeDe, useApi } from '../../components/ui'
import type { Practica, Reporte as TReporte, Resultado } from '../../types'

type Clave = 'contenido' | 'fluidez' | 'ritmo' | 'duracion'

const CRITERIOS: { clave: Clave; titulo: string; formula: string; nota: (r: Resultado) => number; detalle: (r: Resultado) => string }[] = [
  {
    clave: 'contenido', titulo: 'Contenido', formula: 'Contenido', nota: (r) => r.nota_contenido,
    detalle: (r) => `Mencionaste ${r.conceptos_encontrados.length} de ${r.conceptos_encontrados.length + r.conceptos_faltantes.length} conceptos clave (${fmtNum(r.cobertura_conceptos, 0)} %).`,
  },
  {
    clave: 'fluidez', titulo: 'Fluidez Verbal', formula: 'Fluidez', nota: (r) => r.nota_fluidez,
    detalle: (r) => `${r.total_muletillas} muletillas en ${fmtReloj(r.duracion_seg)} (${fmtNum(r.muletillas_por_min)}/min).`,
  },
  {
    clave: 'ritmo', titulo: 'Ritmo de Habla', formula: 'Ritmo', nota: (r) => r.nota_ritmo,
    detalle: (r) => `${fmtNum(r.palabras_por_min, 0)} PPM. Rango meta: 120 - 160 palabras por minuto.`,
  },
  {
    clave: 'duracion', titulo: 'Duración / Concisión', formula: 'Duración', nota: (r) => r.nota_duracion,
    detalle: (r) => `${r.duracion_seg} s de respuesta. Recomendado: ${r.tiempo_min_seg} - ${r.tiempo_max_seg} s.`,
  },
]

const NOMBRE_CRITERIO: Record<string, string> = { contenido: 'Contenido', fluidez: 'Fluidez', ritmo: 'Ritmo', duracion: 'Duración' }

const colorNota = (n: number) => (n >= 80 ? 'var(--success)' : n >= 60 ? 'var(--primary)' : n >= 40 ? 'var(--warning)' : 'var(--danger)')

export default function Reporte() {
  const { id } = useParams()
  const practica = useApi<Practica>(`/api/practicas/${id}`, undefined, [id])
  const analizada = practica.data?.estado === 'analizada'
  const reporte = useApi<TReporte>(analizada ? `/api/practicas/${id}/reporte` : null, undefined, [id])

  if (practica.cargando) return <Cargando />
  if (practica.error) return <Aviso>{practica.error}</Aviso>
  if (!practica.data) return null
  if (!analizada) return <SinReporte practica={practica.data} onCambio={practica.setData} />
  if (reporte.cargando || (!reporte.data && !reporte.error)) return <Cargando texto="Cargando el reporte…" />
  if (reporte.error) return <Aviso>{reporte.error}</Aviso>
  return <VistaReporte practica={reporte.data!.practica} r={reporte.data!.resultado} />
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
    grabando: 'Esta práctica no se llegó a enviar, así que no tiene evaluación.',
    pendiente_analisis: 'El análisis no se completó. Puedes reintentarlo durante las 24 horas siguientes a la grabación.',
    fallida: 'El análisis falló y el audio ya se eliminó. Inicia una nueva práctica.',
  }
  return (
    <div className="status-card">
      <div className={`status-icon-circle ${practica.estado === 'fallida' ? 'status-icon-danger' : 'status-icon-warning'}`} aria-hidden>{practica.estado === 'fallida' ? <X size={28} /> : <Clock size={28} />}</div>
      <Estado estado={practica.estado} />
      <h1 style={{ fontSize: '1.25rem', margin: '0.75rem 0 0.5rem' }}>"{practica.enunciado_pregunta}"</h1>
      <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>{practica.mensaje ?? textos[practica.estado]}</p>
      {error && <Aviso>{error}</Aviso>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        {practica.estado === 'pendiente_analisis' && <Boton onClick={reintentar} cargando={cargando}>Reintentar análisis</Boton>}
        <Link to="/historial" className="btn btn-outline">Ver historial</Link>
        <Link to="/simulador" className="btn btn-outline">Nueva práctica</Link>
      </div>
    </div>
  )
}

function VistaReporte({ practica, r }: { practica: Practica; r: Resultado }) {
  const aportes = CRITERIOS.map((c) => ({ c, nota: c.nota(r), peso: r.pesos[c.clave] ?? 0 }))
  const top = r.muletillas.slice(0, 3).map((m) => `"${m.muletilla}" (${m.cantidad})`).join(', ')
  const enRango = r.palabras_por_min >= 120 && r.palabras_por_min <= 160
  const durOk = r.duracion_seg >= r.tiempo_min_seg && r.duracion_seg <= r.tiempo_max_seg

  return (
    <div style={{ maxWidth: 960 }}>
      <div className="page-head">
        <div>
          <h1 className="page-title">Evaluación de tu Respuesta</h1>
          <p className="page-description">Pregunta: <strong>"{practica.enunciado_pregunta}"</strong></p>
          <p className="page-description text-small">{practica.tipo_nombre} · {fmtCuando(r.fecha_analisis)}</p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to="/historial" className="btn btn-outline btn-sm">Ver en historial</Link>
          <Link to="/simulador" className="btn btn-primary btn-sm">Practicar otra pregunta</Link>
        </div>
      </div>

      <div className="metrics-row">
        <Metrica titulo="Puntaje general" valor={r.puntaje_general} unidad="/100" color={colorPuntaje(r.puntaje_general)}
          pista={r.puntaje_general >= 80 ? 'Desempeño global sólido' : r.puntaje_general >= 60 ? 'Desempeño aceptable, con puntos a mejorar' : 'Hay aspectos importantes por mejorar'} />
        <Metrica titulo="Velocidad al hablar" valor={fmtNum(r.palabras_por_min, 0)} unidad="PPM"
          pista={enRango ? 'Dentro del rango óptimo (120-160)' : r.palabras_por_min < 120 ? 'Por debajo del rango (120-160)' : 'Por encima del rango (120-160)'}
          colorPista={enRango ? 'var(--success)' : 'var(--warning)'} />
        <Metrica titulo="Muletillas detectadas" valor={r.total_muletillas} color={r.total_muletillas ? 'var(--danger)' : 'var(--success)'} pista={top || 'Sin muletillas. ¡Bien!'} />
        <Metrica titulo="Tiempo de respuesta" valor={fmtReloj(r.duracion_seg)} pista={durOk ? 'Extensión recomendada' : `Recomendado: ${r.tiempo_min_seg} - ${r.tiempo_max_seg} s`} colorPista={durOk ? undefined : 'var(--warning)'} />
      </div>

      <div className="formula-card">
        <div className="card-header-clean" style={{ marginBottom: '0.5rem' }}>
          <div>
            <h2 className="card-title">Desglose del puntaje</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Tu puntaje combina estos 4 criterios. Cada uno pesa distinto en la nota final. <Link to="/ayuda#criterios" className="link">¿Cómo se calcula cada nota?</Link></p>
          </div>
        </div>
        <div className="breakdown-grid">
          {aportes.map(({ c, nota, peso }, i) => (
            <div className="breakdown-item" key={c.clave}>
              <div>
                <div className="breakdown-header">
                  <span className="breakdown-title">{i + 1}. {c.titulo}</span>
                  <span className="breakdown-weight">Peso: {Math.round(peso * 100)}%</span>
                </div>
                <div className="breakdown-score" style={{ color: colorNota(nota) }}>{fmtNum(nota, 0)} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>/ 100</span></div>
                <div className="breakdown-points">Aporte: <strong>+{(nota * peso).toFixed(1)} pts</strong></div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.4rem' }}>{c.detalle(r)}</p>
                {c.clave === 'contenido' && (
                  <div className="chips" style={{ fontSize: '0.75rem' }}>
                    {r.conceptos_encontrados.map((x) => <span key={x} className="concept-ok">✓ {x}</span>)}
                    {r.conceptos_faltantes.map((x) => <span key={x} className="concept-miss" title="No mencionado">{x}</span>)}
                  </div>
                )}
              </div>
              <div className="breakdown-bar-track" role="meter" aria-valuenow={nota} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.titulo}: ${fmtNum(nota, 0)} de 100`}>
                <div className="breakdown-bar-fill" style={{ width: `${Math.max(2, nota)}%`, background: colorNota(nota) }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-header-clean">
          <div>
            <h2 className="card-title">Transcripción de tu respuesta</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Las muletillas detectadas aparecen marcadas con resaltador.</p>
          </div>
          <span className="badge badge-gray">Audio: {r.duracion_seg} segundos</span>
        </div>
        <div className="transcript-card">
          "{r.segmentos.length
            ? r.segmentos.map((s, i) => s.muletilla ? <mark key={i} className="word-highlight">{s.texto}</mark> : <span key={i}>{s.texto}</span>)
            : r.transcripcion}"
        </div>
      </div>

      {r.recomendaciones.length > 0 && (
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '1rem' }}>Recomendaciones para mejorar</h2>
          <div className="tips-list">
            {r.recomendaciones.map((rec, i) => (
              <div className="tip-clean-item" key={i}>
                <div className="tip-number">{i + 1}</div>
                <div><strong>{NOMBRE_CRITERIO[rec.criterio] ?? rec.criterio}:</strong> {rec.texto}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
