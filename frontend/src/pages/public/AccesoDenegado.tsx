import { Link, useLocation } from 'react-router-dom'
import { Ban } from 'lucide-react'
import { rutaInicio, useAuth } from '../../auth/AuthContext'
import { etiquetaRol } from '../../lib/format'
import type { Rol } from '../../types'

/** Pantalla 403 del prototipo: se muestra al intentar abrir un módulo de otro rol. */
export default function AccesoDenegado({ requerido }: { requerido: Rol }) {
  const { usuario, salir } = useAuth()
  const loc = useLocation()
  if (!usuario) return null
  return (
    <div className="status-card" style={{ maxWidth: 560 }}>
      <div className="status-icon-circle status-icon-danger" aria-hidden><Ban size={28} /></div>
      <div className="badge badge-rose" style={{ marginBottom: '0.75rem' }}>HTTP 403 · FORBIDDEN</div>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Acceso Denegado por Rol</h1>
      <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
        No tienes los privilegios necesarios para acceder a este módulo. Las funcionalidades están delimitadas por tu cuenta autenticada.
      </p>
      <div className="info-box" style={{ fontSize: '0.825rem', padding: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '0.6rem 0.4rem' }}>
          <span>Cuenta autenticada:</span><strong style={{ color: 'var(--text-main)', overflowWrap: 'anywhere' }}>{usuario.correo}</strong>
          <span>Rol de la sesión:</span><span><span className="badge badge-gray">{etiquetaRol(usuario.rol)}</span></span>
          <span>Módulo solicitado:</span><code style={{ background: '#e2e8f0', padding: '0.15rem 0.4rem', borderRadius: 4, fontSize: '0.78rem', justifySelf: 'start' }}>{loc.pathname}</code>
          <span>Permiso requerido:</span><strong style={{ color: 'var(--danger)' }}>ROLE_{requerido}</strong>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to={rutaInicio(usuario)} className="btn btn-primary">← Volver a mi panel de {etiquetaRol(usuario.rol)}</Link>
        <button className="btn btn-outline" onClick={() => salir()}>Cerrar sesión e iniciar como otro rol</button>
      </div>
    </div>
  )
}
