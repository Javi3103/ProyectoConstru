import { Link } from 'react-router-dom'
import { fmtCuando } from '../../lib/format'
import { Aviso, Cargando, Encabezado, Metrica, TipoBadge, Vacio, useApi } from '../../components/ui'
import type { EstadisticasBanco, EstadisticasPracticas, Page, Propuesta, UsuarioInfo } from '../../types'

/** Nombre del reclutador a partir de su id (ms-banco solo guarda el UUID). */
export function useNombresReclutadores() {
  const r = useApi<Page<UsuarioInfo>>('/api/admin/usuarios', { query: { rol: 'RECLUTADOR', size: 100 } })
  const mapa = new Map((r.data?.content ?? []).map((u) => [u.id, `${u.nombres} ${u.apellidos}`]))
  return (id: string) => mapa.get(id) ?? 'Reclutador'
}

export default function PanelAdmin() {
  const banco = useApi<EstadisticasBanco>('/api/banco/estadisticas')
  const practicas = useApi<EstadisticasPracticas>('/api/practicas/estadisticas')
  const aprobadas = useApi<Page<Propuesta>>('/api/banco/propuestas', { query: { estado: 'aprobada', size: 5 } })
  const rechazadas = useApi<Page<Propuesta>>('/api/banco/propuestas', { query: { estado: 'rechazada', size: 5 } })
  const nombre = useNombresReclutadores()

  const activas = banco.data?.preguntasActivasPorTipo ?? []
  const pendientes = banco.data?.propuestasEnRevision ?? 0
  const recientes = [...(aprobadas.data?.content ?? []), ...(rechazadas.data?.content ?? [])]
    .sort((a, b) => (b.fechaRevision ?? '').localeCompare(a.fechaRevision ?? '')).slice(0, 6)

  return (
    <div style={{ maxWidth: 1050 }}>
      <Encabezado
        titulo="Panel de Administración"
        descripcion="Supervisa el banco de preguntas oficial y gestiona las solicitudes de los reclutadores."
        acciones={<>
          <Link to="/admin/solicitudes" className="btn btn-outline btn-sm">Revisar solicitudes ({pendientes})</Link>
          <Link to="/admin/preguntas" className="btn btn-primary btn-sm">+ Gestionar banco</Link>
        </>}
      />

      {(banco.error || practicas.error) && <Aviso>{banco.error ?? practicas.error}</Aviso>}
      {!banco.data || !practicas.data ? (!banco.error && !practicas.error && <Cargando />) : (
        <div className="metrics-row">
          <Metrica titulo="Preguntas activas en el banco" valor={activas.reduce((a, c) => a + c.cantidad, 0)}
            pista={activas.map((c) => `${c.cantidad} ${c.tipo.toLowerCase()}`).join(' · ')} />
          <Metrica titulo="Solicitudes por revisar" valor={pendientes} color="var(--warning)" pista="Propuestas enviadas por reclutadores" />
          <Metrica titulo="Postulantes con prácticas" valor={practicas.data.postulantes_con_practicas} pista="Usuarios que ya practicaron" />
          <Metrica titulo="Prácticas realizadas" valor={practicas.data.total_practicas} pista={`${practicas.data.analisis_hoy} análisis hoy · total acumulado`} />
        </div>
      )}

      <div className="cards-grid">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '0.4rem' }}>Banco de Preguntas</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>Consulta el catálogo oficial, añade nuevas preguntas por categoría o edita las existentes.</p>
          <Link to="/admin/preguntas" className="btn btn-outline btn-sm">Abrir banco de preguntas →</Link>
        </div>
        <div className="card" style={{ borderLeft: '3px solid var(--warning)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', gap: '0.5rem' }}>
            <h2 className="card-title">Solicitudes de Reclutadores</h2>
            <span className="badge badge-amber">{pendientes} pendientes</span>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>Revisa las propuestas de nuevas preguntas enviadas por los reclutadores y decide si aprobarlas o rechazarlas.</p>
          <Link to="/admin/solicitudes" className="btn btn-primary btn-sm">Moderar solicitudes →</Link>
        </div>
      </div>

      {practicas.data && practicas.data.por_tipo.length > 0 && (
        <div className="card card-flush" style={{ marginBottom: '2rem' }}>
          <div className="card-flush-head"><h2>Prácticas por tipo de entrevista</h2><span className="text-muted text-small">Solo datos agregados</span></div>
          <div className="table-container">
            <table className="clean-table">
              <thead><tr><th>Tipo</th><th>Prácticas</th><th>Puntaje promedio</th></tr></thead>
              <tbody>
                {practicas.data.por_tipo.map((t) => (
                  <tr key={t.tipo}><td><TipoBadge nombre={t.tipo} /></td><td>{t.practicas}</td><td><strong>{t.puntaje_promedio ?? '—'}</strong>{t.puntaje_promedio != null && '/100'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card card-flush">
        <div className="card-flush-head"><h2>Historial de moderación reciente</h2></div>
        {aprobadas.cargando || rechazadas.cargando ? <div style={{ padding: '0 1.5rem' }}><Cargando /></div>
          : recientes.length === 0 ? <Vacio titulo="Todavía no hay propuestas revisadas" />
          : (
            <div className="table-container">
              <table className="clean-table">
                <thead><tr><th>Acción</th><th>Pregunta</th><th>Categoría</th><th>Autor</th><th>Fecha</th><th>Estado</th></tr></thead>
                <tbody>
                  {recientes.map((p) => (
                    <tr key={p.id}>
                      <td><span className={`badge ${p.estado === 'aprobada' ? 'badge-green' : 'badge-rose'}`}>{p.estado === 'aprobada' ? 'Aprobada' : 'Rechazada'}</span></td>
                      <td><strong>{p.enunciado}</strong></td>
                      <td>{p.tipo.nombre}</td>
                      <td>{nombre(p.idReclutador)}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{fmtCuando(p.fechaRevision)}</td>
                      <td>{p.estado === 'aprobada' ? <span className="badge badge-blue">En el banco</span> : <span className="badge badge-gray">Descartada con nota</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  )
}
