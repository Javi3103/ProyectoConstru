import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { rutaInicio, useAuth } from '../../auth/AuthContext'
import { API_URL, ApiError, api } from '../../lib/api'
import { CabeceraAuth, MarcoAuth } from '../../components/Shell'
import { Aviso, Boton, Campo, mensajeDe } from '../../components/ui'
import type { LoginResponse } from '../../types'
import fondoAcceso from '../../assets/fondo-acceso.png'

export default function Login() {
  const { usuario, iniciar, aviso, limpiarAviso } = useAuth()
  const nav = useNavigate()
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<ApiError | null>(null)
  const [reenviado, setReenviado] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  if (usuario) return <Navigate to={rutaInicio(usuario)} replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setCargando(true); setError(null); setReenviado(null); limpiarAviso()
    try {
      const r = await api<LoginResponse>('/api/auth/login', { body: { correo: correo.trim(), password } })
      iniciar(r)
      nav(rutaInicio(r.usuario), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(500, mensajeDe(err)))
    } finally {
      setCargando(false)
    }
  }

  async function reenviar() {
    try {
      const r = await api<{ mensaje: string }>('/api/auth/resend-verification', { body: { correo: correo.trim() } })
      setReenviado(r.mensaje); setError(null)
    } catch (err) { setError(err as ApiError) }
  }

  const sinVerificar = error?.status === 403 && /verific/i.test(error.message)
  return (
    <MarcoAuth fondo={fondoAcceso} fraseArriba>
      <div className="auth-card">
        <CabeceraAuth titulo="Iniciar Sesión" descripcion="Ingresa tus credenciales para acceder a la plataforma" />
        {aviso && <Aviso tipo="info" onCerrar={limpiarAviso}>{aviso}</Aviso>}
        {reenviado && <Aviso tipo="success">✓ {reenviado}</Aviso>}
        {error && (
          <Aviso>
            {error.message}
            {error.status === 0 && API_URL && <> Abre <a href={API_URL} target="_blank" rel="noreferrer" className="link">{API_URL}</a>, acepta el certificado y vuelve a intentarlo.</>}
            {sinVerificar && <> <button type="button" className="link" onClick={reenviar}>Reenviar enlace de confirmación</button></>}
            {error.status === 423 && <> <Link to="/recuperar-password" state={{ correo: correo.trim() }} className="link">Recuperar mi contraseña</Link></>}
          </Aviso>
        )}
        <form onSubmit={enviar} noValidate>
          <Campo etiqueta="Correo electrónico" type="email" autoComplete="email" placeholder="nombre@ejemplo.com" value={correo} onChange={(e) => setCorreo(e.target.value)} required />
          <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <div style={{ textAlign: 'right', marginTop: '-0.5rem', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
            <Link to="/recuperar-password" state={{ correo: correo.trim() }} className="link">¿Olvidaste tu contraseña?</Link>
          </div>
          <Boton type="submit" className="btn-block" style={{ padding: '0.7rem', marginTop: '0.5rem' }} cargando={cargando} disabled={!correo || !password}>Iniciar Sesión</Boton>
        </form>
        <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          ¿No tienes cuenta? <Link to="/registro" className="link">Regístrate</Link>
        </div>
      </div>
    </MarcoAuth>
  )
}
