import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, Clock } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { CabeceraAuth, MarcoAuth } from '../../components/Shell'
import { Aviso, Boton, Campo, Cargando, mensajeDe } from '../../components/ui'
import type { Mensaje } from '../../types'

/** Pantalla "cuenta-verificada" del prototipo: verificación correcta o enlace vencido/inválido. */
export default function Verificar() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(token ? null : { ok: false, texto: 'El enlace no tiene código de verificación.' })
  const hecho = useRef(false)

  useEffect(() => {
    if (!token || hecho.current) return
    hecho.current = true
    api<Mensaje>('/api/auth/verify', { query: { token } })
      .then((r) => setEstado({ ok: true, texto: r.mensaje }))
      .catch((e) => setEstado({ ok: false, texto: mensajeDe(e) }))
  }, [token])

  return (
    <MarcoAuth>
      {!estado ? <div className="auth-card"><Cargando texto="Verificando tu correo…" /></div>
        : estado.ok ? <Exito /> : <Vencido detalle={estado.texto} />}
    </MarcoAuth>
  )
}

function Exito() {
  return (
    <div className="auth-card" style={{ textAlign: 'center', maxWidth: 480 }}>
      <div className="status-icon-circle status-icon-success" aria-hidden><Check size={28} /></div>
      <div className="auth-header">
        <h1 style={{ color: 'var(--success)' }}>¡Cuenta Verificada!</h1>
        <p>Tu dirección de correo ha sido activada y verificada exitosamente.</p>
      </div>
      <div className="info-box">
        <strong>Rol asignado:</strong> Postulante<br />
        <strong>Permisos:</strong> Acceso a simulación de preguntas técnicas, conductuales y situacionales, y a reportes de desempeño individual.
      </div>
      <Link to="/login" className="btn btn-primary btn-block">Iniciar Sesión</Link>
    </div>
  )
}

function Vencido({ detalle }: { detalle: string }) {
  const [correo, setCorreo] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [cargando, setCargando] = useState(false)

  async function solicitar(e: FormEvent) {
    e.preventDefault()
    setCargando(true)
    try {
      await api('/api/auth/resend-verification', { body: { correo: correo.trim() } })
      setMsg({ ok: true, texto: '✓ Se envió un nuevo enlace a tu bandeja. Revisa tu correo.' })
    } catch (err) {
      setMsg({ ok: false, texto: mensajeDe(err) })
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="auth-card" style={{ textAlign: 'center', maxWidth: 480 }}>
      <div className="status-icon-circle status-icon-warning" aria-hidden><Clock size={28} /></div>
      <CabeceraAuth titulo="Enlace Vencido o Inválido" descripcion={detalle} />
      <Aviso tipo="warning">Por tu seguridad, cada enlace de activación es de un solo uso y vence a las 24 horas. Ingresa tu correo para recibir un nuevo enlace.</Aviso>
      {msg && <Aviso tipo={msg.ok ? 'success' : 'error'}>{msg.texto}</Aviso>}
      <form onSubmit={solicitar} style={{ textAlign: 'left' }}>
        <Campo etiqueta="Correo registrado" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} required />
        <Boton type="submit" className="btn-block" cargando={cargando} disabled={!correo}>Solicitar nuevo enlace de activación</Boton>
      </form>
      <div style={{ marginTop: '1.5rem', fontSize: '0.825rem', color: 'var(--text-muted)' }}>
        ¿Ya lograste activar tu cuenta? <Link to="/login" className="link">Inicia sesión</Link>
      </div>
    </div>
  )
}
