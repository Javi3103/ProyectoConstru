import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { fmtCuando } from '../../lib/format'
import { Aviso, Cargando, Encabezado, Estado, Metrica, TipoBadge, Vacio, useApi } from '../../components/ui'
import type { Page, Propuesta } from '../../types'

export function observacion(p: Propuesta): { texto: string; color: string } {
  if (p.estado === 'en_revision') return { texto: 'En cola de revisión por el administrador.', color: 'var(--text-muted)' }
  if (p.estado === 'aprobada') return { texto: p.notaRevision ? `"${p.notaRevision}"` : 'Añadida al banco oficial activo.', color: 'var(--success)' }
  return { texto: p.notaRevision ? `"${p.notaRevision}"` : 'Rechazada.', color: 'var(--danger)' }
}

export default function PanelReclutador() {
  const { usuario } = useAuth()
  const mias = useApi<Page<Propuesta>>('/api/banco/propuestas/mias', { query: { size: 100 } })
  const todas = mias.data?.content ?? []
  const contar = (e: string) => todas.filter((p) => p.estado === e).length

  return (
    <div style={{ maxWidth: 1000 }}>
      <Encabezado
        titulo={`Bienvenido, ${usuario?.nombres ?? ''}`}
        descripcion="Aporta preguntas frecuentes de procesos de selección reales para enriquecer el banco de prácticas."
        acciones={<Link to="/reclutador/proponer" className="btn btn-primary">+ Proponer nueva pregunta</Link>}
      />

      {mias.error ? <Aviso>{mias.error}</Aviso> : mias.cargando ? <Cargando /> : (
        <div className="metrics-row">
          <Metrica titulo="Preguntas enviadas" valor={mias.data?.totalElements ?? 0} pista="Total propuestas" />
          <Metrica titulo="Aprobadas por el admin" valor={contar('aprobada')} color="var(--success)" pista="Actualmente en el simulador" />
          <Metrica titulo="En revisión" valor={contar('en_revision')} color="var(--warning)" pista="En cola de moderación" />
          <Metrica titulo="Rechazadas" valor={contar('rechazada')} color="var(--danger)" pista="Con observaciones del admin" />
        </div>
      )}

      <div className="cards-grid">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '0.4rem' }}>Proponer Nueva Pregunta</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>Completa el formulario indicando el enunciado, la categoría, los conceptos clave y la justificación laboral.</p>
          <Link to="/reclutador/proponer" className="btn btn-outline btn-sm">Abrir formulario →</Link>
        </div>
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '0.4rem' }}>Estado de Mis Propuestas</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>Verifica si tus preguntas fueron aprobadas o consulta las observaciones dejadas por el administrador.</p>
          <Link to="/reclutador/propuestas" className="btn btn-primary btn-sm">Ver listado de estados →</Link>
        </div>
      </div>

      <div className="card card-flush">
        <div className="card-flush-head">
          <h2>Propuestas recientes</h2>
          <Link to="/reclutador/propuestas" className="link" style={{ fontSize: '0.825rem', fontWeight: 500 }}>Ver todas →</Link>
        </div>
        {todas.length === 0 ? (
          <Vacio titulo="Aún no has enviado propuestas" accion={<Link to="/reclutador/proponer" className="btn btn-primary btn-sm">Proponer mi primera pregunta</Link>} />
        ) : (
          <div className="table-container">
            <table className="clean-table">
              <thead><tr><th>Pregunta</th><th>Categoría</th><th>Fecha</th><th>Estado</th><th>Retroalimentación del Admin</th></tr></thead>
              <tbody>
                {todas.slice(0, 5).map((p) => {
                  const o = observacion(p)
                  return (
                    <tr key={p.id}>
                      <td><strong>{p.enunciado}</strong></td>
                      <td><TipoBadge nombre={p.tipo.nombre} /></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{fmtCuando(p.fechaEnvio)}</td>
                      <td><Estado estado={p.estado} /></td>
                      <td style={{ color: o.color, fontSize: '0.8rem' }}>{o.texto}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
