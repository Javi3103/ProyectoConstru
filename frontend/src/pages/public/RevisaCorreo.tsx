import { useState } from 'react'
import { MailCheck, RotateCw } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../../lib/api'
import { CabeceraAuth, MarcoAuth } from '../../components/Shell'
import { Aviso, Boton, mensajeDe } from '../../components/ui'

export default function RevisaCorreo() {
  const correo = (useLocation().state as { correo?: string } | null)?.correo ?? ''
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [cargando, setCargando] = useState(false)

  async function reenviar() {
    setCargando(true)
    try {
      await api('/api/auth/resend-verification', { body: { correo } })
      setMsg({ ok: true, texto: '✓ Se ha reenviado un nuevo enlace a tu correo.' })
    } catch (e) {
      setMsg({ ok: false, texto: mensajeDe(e) })
    } finally {
      setCargando(false)
    }
  }

  return (
    <MarcoAuth pie={{ a: '/login', texto: '← Volver al inicio de sesión' }}>
      <div className="auth-card" style={{ textAlign: 'center', maxWidth: 480 }}>
        <div className="status-icon-circle status-icon-info" aria-hidden><MailCheck size={28} /></div>
        <CabeceraAuth
          titulo="Revisa tu correo electrónico"
          descripcion={correo ? <>Hemos enviado un enlace de activación a:<br /><strong style={{ color: 'var(--text-main)' }}>{correo}</strong></> : 'Hemos enviado un enlace de activación a tu correo.'}
        />
        <div className="info-box">
          Haz clic en el enlace recibido para verificar tu identidad y activar tu perfil. El enlace vence en 24 horas. Si no lo encuentras en unos minutos, revisa tu carpeta de correo no deseado (spam).
        </div>
        {msg && <Aviso tipo={msg.ok ? 'success' : 'error'}>{msg.texto}</Aviso>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {correo && <Boton variante="outline" className="btn-block" onClick={reenviar} cargando={cargando}><RotateCw size={16} aria-hidden /> Reenviar enlace de confirmación</Boton>}
          <Link to="/login" className="btn btn-primary btn-block">Ir a iniciar sesión</Link>
        </div>
        <div style={{ marginTop: '1.5rem', fontSize: '0.825rem', color: 'var(--text-muted)' }}>
          ¿Te equivocaste de correo? <Link to="/registro" className="link">Regístrate de nuevo</Link>
        </div>
      </div>
    </MarcoAuth>
  )
}
