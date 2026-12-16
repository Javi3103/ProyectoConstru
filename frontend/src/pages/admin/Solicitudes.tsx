import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { etiquetaNivel, fmtCuando } from '../../lib/format'
import { useNombresReclutadores } from './Panel'
import { AreaTexto, Aviso, Boton, Cargando, Encabezado, Modal, TipoBadge, Vacio, mensajeDe, useApi } from '../../components/ui'
import type { Page, Propuesta } from '../../types'

export default function Solicitudes() {
  const pendientes = useApi<Page<Propuesta>>('/api/banco/propuestas', { query: { estado: 'en_revision', size: 50 } })
  const aprobadas = useApi<Page<Propuesta>>('/api/banco/propuestas', { query: { estado: 'aprobada', size: 3 } })
  const rechazadas = useApi<Page<Propuesta>>('/api/banco/propuestas', { query: { estado: 'rechazada', size: 3 } })
  const nombre = useNombresReclutadores()
  const [rechazando, setRechazando] = useState<Propuesta | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  const recargar = () => { pendientes.recargar(); aprobadas.recargar(); rechazadas.recargar() }
  const revisadas = [...(aprobadas.data?.content ?? []), ...(rechazadas.data?.content ?? [])]
    .sort((a, b) => (b.fechaRevision ?? '').localeCompare(a.fechaRevision ?? '')).slice(0, 4)

  async function aprobar(p: Propuesta) {
    setOcupado(p.id); setAviso(null)
    try {
      await api(`/api/banco/propuestas/${p.id}/aprobar`, { method: 'POST' })
      setAviso({ tipo: 'success', texto: '✓ Pregunta añadida con éxito al banco oficial. Los postulantes ya pueden practicarla.' })
      recargar()
    } catch (e) { setAviso({ tipo: 'error', texto: mensajeDe(e) }) }
    finally { setOcupado(null) }
  }

  return (
    <div style={{ maxWidth: 1000 }}>
      <Encabezado
        titulo="Moderación de Propuestas"
        descripcion="Revisa las preguntas enviadas por reclutadores antes de publicarlas en el banco oficial."
        acciones={<Link to="/admin/preguntas" className="btn btn-outline btn-sm">Ver banco oficial →</Link>}
      />
      {aviso && <Aviso tipo={aviso.tipo} onCerrar={() => setAviso(null)}>{aviso.texto}</Aviso>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {pendientes.error ? <Aviso>{pendientes.error}</Aviso>
          : !pendientes.data ? <Cargando />
          : pendientes.data.content.length === 0 ? <div className="card"><Vacio titulo="No hay solicitudes pendientes">Cuando un reclutador proponga una pregunta, aparecerá aquí.</Vacio></div>
          : pendientes.data.content.map((p) => (
            <div className="card" key={p.id}>
              <div className="request-head">
                <div className="request-badges">
                  <span className="badge badge-amber">Pendiente de revisión</span>
                  <TipoBadge nombre={p.tipo.nombre} />
                  <span className="badge badge-gray">{etiquetaNivel(p.nivel)}</span>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Enviada por <strong>{nombre(p.idReclutador)}</strong> (Reclutador) · {fmtCuando(p.fechaEnvio)}</div>
              </div>
              <h2 className="request-title">"{p.enunciado}"</h2>
              <div className="request-just">
                <strong>Justificación del reclutador:</strong> "{p.justificacion}"<br />
                <strong>Conceptos clave:</strong> {p.conceptos.join(', ')}
              </div>
              <div className="request-actions">
                <Boton variante="outline" sm disabled={ocupado === p.id} onClick={() => setRechazando(p)}>Rechazar con nota</Boton>
                <Boton sm cargando={ocupado === p.id} onClick={() => aprobar(p)}>Aprobar para el banco</Boton>
              </div>
            </div>
          ))}

        {revisadas.length > 0 && <h2 className="section-title" style={{ marginTop: '1rem', marginBottom: 0 }}>Revisadas recientemente</h2>}
        {revisadas.map((p) => (
          <div className="card" key={p.id} style={{ opacity: 0.85 }}>
            <div className="request-head" style={{ marginBottom: '0.5rem' }}>
              <div className="request-badges">
                <span className={`badge ${p.estado === 'aprobada' ? 'badge-green' : 'badge-rose'}`}>{p.estado === 'aprobada' ? 'Aprobada e integrada' : 'Rechazada con nota'}</span>
                <TipoBadge nombre={p.tipo.nombre} />
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{nombre(p.idReclutador)} · {fmtCuando(p.fechaRevision)}</div>
            </div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '0.4rem' }}>"{p.enunciado}"</h2>
            {p.estado === 'aprobada'
              ? <div style={{ fontSize: '0.8rem', color: 'var(--success)' }}>✓ Publicada en el banco activo. Los postulantes ya pueden practicarla.</div>
              : <div style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>✕ Observación enviada: "{p.notaRevision}"</div>}
          </div>
        ))}
      </div>

      <Modal abierto={!!rechazando} titulo="Rechazar propuesta" onCerrar={() => setRechazando(null)}>
        {rechazando && (
          <Rechazo propuesta={rechazando} onCancelar={() => setRechazando(null)}
            onListo={() => { setRechazando(null); setAviso({ tipo: 'success', texto: 'Propuesta rechazada. El reclutador verá tu observación.' }); recargar() }} />
        )}
      </Modal>
    </div>
  )
}

function Rechazo({ propuesta, onCancelar, onListo }: { propuesta: Propuesta; onCancelar: () => void; onListo: () => void }) {
  const [nota, setNota] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function rechazar() {
    if (!nota.trim()) return setError('La observación es obligatoria al rechazar una propuesta (RN-06).')
    setCargando(true); setError(null)
    try {
      await api(`/api/banco/propuestas/${propuesta.id}/rechazar`, { body: { nota: nota.trim() } })
      onListo()
    } catch (e) { setError(mensajeDe(e)) }
    finally { setCargando(false) }
  }

  return (
    <>
      <p className="text-muted" style={{ fontSize: '0.875rem', marginBottom: '1rem' }}>"{propuesta.enunciado}"</p>
      <AreaTexto etiqueta="Observación para el reclutador" placeholder="Ej. Pregunta duplicada o alcance no prioritario." rows={4}
        value={nota} onChange={(e) => setNota(e.target.value)} error={error ?? undefined} ayuda="Explica qué cambiar para que la pregunta pueda aprobarse." />
      <div className="modal-actions">
        <Boton variante="outline" onClick={onCancelar}>Cancelar</Boton>
        <Boton variante="danger" cargando={cargando} onClick={rechazar}>Rechazar propuesta</Boton>
      </div>
    </>
  )
}
