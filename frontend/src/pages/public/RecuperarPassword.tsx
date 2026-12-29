import { useState, type FormEvent } from 'react'
import { MailCheck } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../../lib/api'
import { CabeceraAuth, MarcoAuth } from '../../components/Shell'
import { Aviso, Boton, Campo, mensajeDe } from '../../components/ui'
import fondoRecuperar from '../../assets/fondo-recuperar.png'

/** Paso 1 de "Olvidé mi contraseña": pide el correo y envía el enlace (vence en 30 min). */
export default function RecuperarPassword() {
  const inicial = (useLocation().state as { correo?: string } | null)?.correo ?? ''
  const [correo, setCorreo] = useState(inicial)
  const [enviado, setEnviado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function enviar(e?: FormEvent) {
    e?.preventDefault()
    setCargando(true); setError(null)
    try {
      await api('/api/auth/forgot-password', { body: { correo: correo.trim() } })
      setEnviado(true)
    } catch (err) {
      setError(mensajeDe(err))
    } finally {
      setCargando(false)
    }
  }

  return (
    <MarcoAuth fondo={fondoRecuperar} fraseArriba pie={{ a: '/login', texto: '← Volver al inicio de sesión' }}>
      <div className="auth-card" style={{ maxWidth: 480 }}>
        {enviado ? (
          <div style={{ textAlign: 'center' }}>
            <div className="status-icon-circle status-icon-info" aria-hidden><MailCheck size={28} /></div>
            <CabeceraAuth
              titulo="Revisa tu correo electrónico"
              descripcion={<>Si <strong style={{ color: 'var(--text-main)' }}>{correo.trim()}</strong> pertenece a una cuenta activa, te enviamos un enlace para crear una contraseña nueva.</>}
            />
            <div className="info-box">
              El enlace vence en 30 minutos y solo se puede usar una vez. Si no lo encuentras, revisa tu carpeta de correo no deseado (spam).
            </div>
            {error && <Aviso>{error}</Aviso>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <Boton variante="outline" className="btn-block" onClick={() => enviar()} cargando={cargando}>Enviar el enlace de nuevo</Boton>
              <Link to="/login" className="btn btn-primary btn-block">Ir a iniciar sesión</Link>
            </div>
          </div>
        ) : (
          <>
            <CabeceraAuth titulo="¿Olvidaste tu contraseña?" descripcion="Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva." />
            {error && <Aviso>{error}</Aviso>}
            <form onSubmit={enviar} noValidate>
              <Campo etiqueta="Correo electrónico" type="email" autoComplete="email" placeholder="nombre@ejemplo.com"
                value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus />
              <Boton type="submit" className="btn-block" style={{ padding: '0.7rem', marginTop: '0.5rem' }} cargando={cargando}
                disabled={!/^\S+@\S+\.\S+$/.test(correo.trim())}>
                Enviar enlace de recuperación
              </Boton>
            </form>
            <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              ¿Ya la recordaste? <Link to="/login" className="link">Iniciar sesión</Link>
            </div>
          </>
        )}
      </div>
    </MarcoAuth>
  )
}
