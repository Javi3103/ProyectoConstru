import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtNum } from '../../lib/format'
import { GraficaEvolucion } from '../../components/GraficaEvolucion'
import { TablaPracticas } from '../../components/TablaPracticas'
import { Aviso, Cargando, Encabezado, Paginacion, Vacio, useApi } from '../../components/ui'
import type { Page, Practica, Progreso, Tipo } from '../../types'

export default function Historial() {
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const [f, setF] = useState({ tipo: '', estado: '', desde: '', hasta: '' })
  const [page, setPage] = useState(0)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF({ ...f, [k]: e.target.value }); setPage(0) }
  const lista = useApi<Page<Practica>>('/api/practicas', { query: { ...f, page } }, [f.tipo, f.estado, f.desde, f.hasta, page])
  const prog = useApi<Progreso>('/api/practicas/progreso', { query: { tipo: f.tipo } }, [f.tipo])

  const serie = prog.data?.serie ?? []
  const primero = serie[0], ultimo = serie.at(-1)
  const ppmProm = serie.length ? serie.reduce((a, s) => a + s.palabras_por_min, 0) / serie.length : null
  const reduccion = prog.data?.mejora?.reduccion_muletillas_pct
    ?? (primero && ultimo && primero.muletillas_por_min > 0 ? ((primero.muletillas_por_min - ultimo.muletillas_por_min) / primero.muletillas_por_min) * 100 : null)
  const nombreTipo = tipos.data?.find((t) => t.id === f.tipo)?.nombre

  return (
    <div style={{ maxWidth: 1000 }}>
      <Encabezado
        titulo="Historial y Evolución"
        descripcion="Consulta tus sesiones de práctica pasadas y tu progreso a lo largo del tiempo."
        acciones={<Link to="/simulador" className="btn btn-primary">+ Nueva práctica</Link>}
      />

      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="card-header-clean" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 className="card-title">Evolución de Rendimiento</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {serie.length ? `Tus ${serie.length} sesiones analizadas${nombreTipo ? ` de tipo ${nombreTipo}` : ''}, en orden cronológico` : 'Sin sesiones analizadas todavía'}
            </p>
          </div>
          <div className="chart-legend">
            <span><span className="dot" style={{ background: 'var(--primary)' }} />Puntaje general</span>
            <span><span className="dot" style={{ background: 'var(--danger)' }} />Muletillas por minuto</span>
          </div>
        </div>
        {prog.error ? <Aviso>{prog.error}</Aviso> : prog.cargando && !prog.data ? <Cargando /> : serie.length === 0 ? (
          <Vacio titulo="Todavía no hay prácticas analizadas">Tu evolución aparece aquí después de tu primer análisis.</Vacio>
        ) : (
          <>
            <div className="chart-wrap"><GraficaEvolucion serie={serie} /></div>
            <div className="chart-stats">
              <div>Reducción de muletillas: <strong style={{ color: reduccion != null && reduccion > 0 ? 'var(--success)' : 'var(--text-main)' }}>{reduccion == null ? '—' : `${reduccion > 0 ? '-' : '+'}${fmtNum(Math.abs(reduccion), 0)}%`}</strong>
                {primero && ultimo && <> (de {fmtNum(primero.muletillas_por_min)} a {fmtNum(ultimo.muletillas_por_min)}/min)</>}</div>
              <div>Ritmo promedio: <strong style={{ color: 'var(--text-main)' }}>{ppmProm == null ? '—' : `${fmtNum(ppmProm, 0)} PPM`}</strong></div>
              <div>Mejora de puntaje: <strong style={{ color: 'var(--primary)' }}>{primero && ultimo ? `${ultimo.puntaje_general - primero.puntaje_general >= 0 ? '+' : ''}${ultimo.puntaje_general - primero.puntaje_general} puntos` : '—'}</strong>
                {prog.data?.mejora?.puntaje_pct != null && <> ({prog.data.mejora.puntaje_pct > 0 ? '+' : ''}{fmtNum(prog.data.mejora.puntaje_pct)}% primeras 3 vs. últimas 3)</>}</div>
            </div>
            {prog.data?.mensaje && <p className="text-muted text-small" style={{ marginTop: '0.75rem' }}>{prog.data.mensaje}</p>}
            <p className="text-small" style={{ marginTop: '0.75rem' }}><Link to="/ayuda#historial" className="link">¿Cómo leer esta gráfica?</Link></p>
          </>
        )}
      </div>

      <div className="card card-flush">
        <div className="card-flush-head">
          <h2>Historial de prácticas</h2>
          <div className="filter-group">
            <label className="sr-only" htmlFor="f-tipo">Categoría</label>
            <select id="f-tipo" className="form-select form-input-sm" value={f.tipo} onChange={set('tipo')}>
              <option value="">Todas las categorías</option>
              {tipos.data?.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
            <label className="sr-only" htmlFor="f-estado">Estado</label>
            <select id="f-estado" className="form-select form-input-sm" value={f.estado} onChange={set('estado')}>
              <option value="">Todos los estados</option>
              <option value="analizada">Analizadas</option>
              <option value="pendiente_analisis">Pendientes de análisis</option>
              <option value="fallida">Fallidas</option>
            </select>
            <label className="sr-only" htmlFor="f-desde">Desde</label>
            <input id="f-desde" type="date" className="form-input form-input-sm" value={f.desde} onChange={set('desde')} title="Desde" />
            <label className="sr-only" htmlFor="f-hasta">Hasta</label>
            <input id="f-hasta" type="date" className="form-input form-input-sm" value={f.hasta} onChange={set('hasta')} title="Hasta" />
          </div>
        </div>
        {lista.error ? <div style={{ padding: '1rem' }}><Aviso>{lista.error}</Aviso></div>
          : !lista.data ? <div style={{ padding: '0 1.5rem' }}><Cargando /></div>
          : lista.data.content.length === 0 ? <Vacio titulo="No hay prácticas con estos filtros" />
          : (
            <div style={{ opacity: lista.cargando ? 0.6 : 1 }}>
              <TablaPracticas practicas={lista.data.content} numerar={(i) => lista.data!.totalElements - page * lista.data!.size - i} />
              <Paginacion page={page} size={lista.data.size} total={lista.data.totalElements} onPage={setPage} nombre="sesiones" />
            </div>
          )}
      </div>
    </div>
  )
}
