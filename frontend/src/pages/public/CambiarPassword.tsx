import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { rutaInicio, useAuth } from '../../auth/AuthContext'
import { api } from '../../lib/api'
import { CabeceraAuth, MarcoAuth } from '../../components/Shell'
import { Requisitos, passwordSegura } from '../../components/Requisitos'
import { Aviso, Boton, Campo, Encabezado, mensajeDe } from '../../components/ui'
import type { LoginResponse } from '../../types'

function Formulario({ onListo }: { onListo: (r: LoginResponse) => void }) {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!passwordSegura(nueva)) return setError('La nueva contraseña no cumple los requisitos de seguridad.')
    if (nueva !== confirmar) return setError('Las contraseñas nuevas no coinciden.')
    setCargando(true); setError(null)
    try {
      onListo(await api<LoginResponse>('/api/auth/change-password', { body: { passwordActual: actual, passwordNueva: nueva } }))
    } catch (err) {
      setError(mensajeDe(err))
    } finally {
      setCargando(false)
    }
  }

  return (
    <form onSubmit={enviar} noValidate>
      {error && <Aviso>{error}</Aviso>}
      <Campo etiqueta="Contraseña actual" type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} />
      <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} />
      <Campo etiqueta="Confirmar nueva contraseña" type="password" autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)}
        error={confirmar && confirmar !== nueva ? 'Las contraseñas no coinciden.' : undefined} />
      <Requisitos password={nueva} />
      <Boton type="submit" className="btn-block" cargando={cargando} disabled={!actual || !passwordSegura(nueva) || nueva !== confirmar}>Guardar contraseña</Boton>
    </form>
  )
}

export default function CambiarPassword() {
  const { usuario, iniciar, salir } = useAuth()
  const nav = useNavigate()
  const [listo, setListo] = useState(false)
  const obligatorio = !!usuario?.debeCambiarPassword

  const onListo = (r: LoginResponse) => {
    iniciar(r)
    if (obligatorio) nav(rutaInicio(r.usuario), { replace: true })
    else setListo(true)
  }

  if (obligatorio) {
    return (
      <MarcoAuth pie={null}>
        <div className="auth-card" style={{ maxWidth: 480 }}>
          <CabeceraAuth etiqueta="Primer ingreso" titulo="Cambia tu contraseña" descripcion="Entraste con una contraseña temporal. Antes de continuar, define una nueva." />
          <Formulario onListo={onListo} />
          <div style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.85rem' }}>
            <button className="link" onClick={() => salir()}>Cerrar sesión</button>
          </div>
        </div>
      </MarcoAuth>
    )
  }

  return (
    <div style={{ maxWidth: 520 }}>
      <Encabezado titulo="Cambiar contraseña" descripcion="Actualiza la contraseña con la que ingresas a la plataforma." />
      <div className="card">
        {listo ? <Aviso tipo="success">✓ Contraseña actualizada correctamente.</Aviso> : <Formulario onListo={onListo} />}
      </div>
    </div>
  )
}
