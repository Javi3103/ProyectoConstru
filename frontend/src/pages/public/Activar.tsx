import { useState, type FormEvent } from 'react'
import { Clock } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { rutaInicio, useAuth } from '../../auth/AuthContext'
import { api } from '../../lib/api'
import { etiquetaRol } from '../../lib/format'
import { CabeceraAuth, MarcoAuth } from '../../components/Shell'
import { Requisitos, passwordSegura } from '../../components/Requisitos'
import { Aviso, Boton, Campo, Cargando, mensajeDe, useApi } from '../../components/ui'
import type { InvitacionInfo, LoginResponse } from '../../types'

export default function Activar() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const { iniciar } = useAuth()
  const nav = useNavigate()
  const inv = useApi<InvitacionInfo>(token ? '/api/auth/invitacion' : null, { query: { token } })
  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [acepto, setAcepto] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!passwordSegura(password)) return setError('La contraseña no cumple los requisitos de seguridad.')
    if (password !== confirmar) return setError('Las contraseñas no coinciden.')
    setCargando(true); setError(null)
    try {
      const r = await api<LoginResponse>('/api/auth/activate', { body: { token, password } })
      iniciar(r)
      nav(rutaInicio(r.usuario), { replace: true })
    } catch (err) {
      setError(mensajeDe(err))
    } finally {
      setCargando(false)
    }
  }

  const rol = inv.data ? etiquetaRol(inv.data.rol) : ''
  return (
    <MarcoAuth>
      <div className="auth-card" style={{ maxWidth: 480 }}>
        {!token ? <Aviso>El enlace no tiene código de invitación. Ábrelo de nuevo desde el correo.</Aviso>
          : inv.cargando ? <Cargando texto="Revisando la invitación…" />
          : inv.error ? (
            <div style={{ textAlign: 'center' }}>
              <div className="status-icon-circle status-icon-warning" aria-hidden><Clock size={28} /></div>
              <CabeceraAuth titulo="Invitación no válida" descripcion={`${inv.error} Pide al administrador que te reenvíe la invitación (vence a las 48 horas).`} />
            </div>
          ) : inv.data && (
            <>
              <CabeceraAuth
                etiqueta={inv.data.rol === 'RECLUTADOR' ? 'Invitación Corporativa' : 'Invitación'}
                titulo={`Activar Cuenta de ${rol}`}
                descripcion={inv.data.rol === 'RECLUTADOR' ? 'Define tu contraseña de acceso para comenzar a proponer y gestionar preguntas.' : 'Define tu contraseña de acceso para administrar la plataforma.'}
              />
              <div className="info-box" style={{ color: 'var(--text-main)' }}>
                <div style={{ marginBottom: '0.35rem' }}><span className="text-muted">{rol} invitado:</span> <strong>{inv.data.nombres} {inv.data.apellidos}</strong></div>
                <div style={{ marginBottom: inv.data.empresa ? '0.35rem' : 0 }}><span className="text-muted">Correo asignado:</span> <strong>{inv.data.correo}</strong></div>
                {inv.data.empresa && <div><span className="text-muted">Organización:</span> <strong>{inv.data.empresa}</strong></div>}
              </div>
              {error && <Aviso>{error}</Aviso>}
              <form onSubmit={enviar} noValidate>
                <Campo etiqueta="Crear contraseña" type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} />
                <Campo etiqueta="Confirmar contraseña" type="password" autoComplete="new-password" placeholder="Repite la contraseña" value={confirmar} onChange={(e) => setConfirmar(e.target.value)}
                  error={confirmar && confirmar !== password ? 'Las contraseñas no coinciden.' : undefined} />
                <Requisitos password={password} />
                {inv.data.rol === 'RECLUTADOR' && (
                  <div className="form-group">
                    <label className="check-label">
                      <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
                      <span>Acepto las políticas de confidencialidad y propiedad de las preguntas técnicas propuestas.</span>
                    </label>
                  </div>
                )}
                <Boton type="submit" className="btn-block" style={{ padding: '0.75rem' }} cargando={cargando}
                  disabled={!passwordSegura(password) || password !== confirmar || (inv.data.rol === 'RECLUTADOR' && !acepto)}>
                  Activar cuenta e ingresar al panel
                </Boton>
              </form>
            </>
          )}
        <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          ¿Ya activaste tu cuenta antes? <Link to="/login" className="link">Iniciar sesión</Link>
        </div>
      </div>
    </MarcoAuth>
  )
}
