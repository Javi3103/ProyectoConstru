import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { fmtCuando } from '../../lib/format'
import { observacion } from './Panel'
import { Aviso, Cargando, Encabezado, Estado, Paginacion, TipoBadge, Vacio, cx, useApi } from '../../components/ui'
import type { Page, Propuesta } from '../../types'

const TAMANO = 10
const ESTADOS = [
  { valor: 'todas', texto: 'Todas' },
  { valor: 'aprobada', texto: 'Aprobadas' },
  { valor: 'en_revision', texto: 'En revisión' },
  { valor: 'rechazada', texto: 'Rechazadas' },
]

export default function MisPropuestas() {
  const avisoInicial = (useLocation().state as { aviso?: string } | null)?.aviso ?? null
  const [aviso, setAviso] = useState(avisoInicial)
  // Un reclutador tiene pocas propuestas: se cargan todas y se filtran aquí, como en el prototipo.
  const mias = useApi<Page<Propuesta>>('/api/banco/propuestas/mias', { query: { size: 100 } })
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState('todas')
  const [estado, setEstado] = useState('todas')
  const [page, setPage] = useState(0)

  const todas = mias.data?.content ?? []
  const tipos = [...new Set(todas.map((p) => p.tipo.nombre))].sort((a, b) => a.localeCompare(b, 'es'))
  const base = todas.filter((p) => (tipo === 'todas' || p.tipo.nombre === tipo) && (!q || `${p.enunciado} ${p.conceptos.join(' ')}`.toLowerCase().includes(q.toLowerCase())))
  const filtradas = base.filter((p) => estado === 'todas' || p.estado === estado)
  const pagina = filtradas.slice(page * TAMANO, (page + 1) * TAMANO)

  return (
    <div style={{ maxWidth: 1050 }}>
      <Encabezado
        titulo="Estado de Mis Propuestas"
        descripcion="Consulta si tus preguntas fueron aprobadas para el banco o si tienen notas del administrador."
        acciones={<Link to="/reclutador/proponer" className="btn btn-primary">+ Proponer otra pregunta</Link>}
      />
      {aviso && <Aviso tipo="success" onCerrar={() => setAviso(null)}>✓ {aviso}</Aviso>}

      <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
        <div className="filter-bar">
          <div className="filter-group" style={{ flex: 1, maxWidth: 420 }}>
            <label className="sr-only" htmlFor="buscar">Buscar</label>
            <input id="buscar" type="search" className="form-input" placeholder="Buscar en mis propuestas..." value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} style={{ flex: 1 }} />
            <label className="sr-only" htmlFor="tipo">Tipo</label>
            <select id="tipo" className="form-select" style={{ width: 150 }} value={tipo} onChange={(e) => { setTipo(e.target.value); setPage(0) }}>
              <option value="todas">Cualquier tipo</option>
              {tipos.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="filter-group" role="group" aria-label="Estado">
            {ESTADOS.map((e) => (
              <button key={e.valor} className={cx('btn btn-sm', estado === e.valor ? 'btn-dark' : 'btn-outline')} aria-pressed={estado === e.valor}
                onClick={() => { setEstado(e.valor); setPage(0) }}>
                {e.texto} ({e.valor === 'todas' ? base.length : base.filter((p) => p.estado === e.valor).length})
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card card-flush">
        {mias.error ? <div style={{ padding: '1rem' }}><Aviso>{mias.error}</Aviso></div>
          : mias.cargando ? <div style={{ padding: '0 1.5rem' }}><Cargando /></div>
          : filtradas.length === 0 ? (
            <Vacio titulo={todas.length ? 'No hay propuestas con estos filtros' : 'Aún no tienes propuestas'}
              accion={!todas.length && <Link to="/reclutador/proponer" className="btn btn-primary btn-sm">Proponer mi primera pregunta</Link>}>
              {!todas.length && 'Las preguntas aprobadas pasan al banco y los postulantes las responden en sus prácticas.'}
            </Vacio>
          ) : (
            <>
              <div className="table-container">
                <table className="clean-table">
                  <thead><tr><th>Pregunta Propuesta</th><th>Categoría</th><th>Fecha</th><th>Estado</th><th>Observaciones del Administrador</th><th><span className="sr-only">Acciones</span></th></tr></thead>
                  <tbody>
                    {pagina.map((p) => {
                      const o = observacion(p)
                      return (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.enunciado}</strong>
                            <div className="cell-sub">Conceptos: {p.conceptos.join(', ')}</div>
                          </td>
                          <td><TipoBadge nombre={p.tipo.nombre} /></td>
                          <td style={{ whiteSpace: 'nowrap' }}>{fmtCuando(p.fechaEnvio)}</td>
                          <td><Estado estado={p.estado} /></td>
                          <td style={{ fontSize: '0.8rem', color: o.color }}>{o.texto}</td>
                          <td className="actions-cell">{p.estado === 'en_revision' && <Link to={`/reclutador/propuestas/${p.id}/editar`} className="btn btn-outline btn-sm">Editar</Link>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <Paginacion page={page} size={TAMANO} total={filtradas.length} onPage={setPage} nombre="propuestas registradas" />
            </>
          )}
      </div>
    </div>
  )
}
