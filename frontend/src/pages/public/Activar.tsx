import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { rutaInicio, useAuth } from '../../auth/AuthContext'
import { api } from '../../lib/api'
import { etiquetaRol } from '../../lib/format'
import { MarcoPublico } from '../../components/Shell'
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
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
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

  return (
    <MarcoPublico titulo="Activa tu cuenta" descripcion="Elige la contraseña con la que vas a entrar.">
      {!token ? <Aviso>El enlace no tiene código de invitación. Ábrelo de nuevo desde el correo.</Aviso>
        : inv.cargando ? <Cargando texto="Revisando la invitación…" />
        : inv.error ? <Aviso>{inv.error} Pide al administrador que te reenvíe la invitación.</Aviso>
        : inv.data && (
          <form onSubmit={enviar} className="space-y-4" noValidate>
            <div className="rounded-lg bg-petroleo-claro px-4 py-3 text-[15px]">
              <p className="font-semibold">{inv.data.nombres} {inv.data.apellidos}</p>
              <p className="text-suave">{inv.data.correo} · {etiquetaRol(inv.data.rol)}{inv.data.empresa ? ` en ${inv.data.empresa}` : ''}</p>
            </div>
            {error && <Aviso>{error}</Aviso>}
            <Campo etiqueta="Contraseña" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} ayuda="Mínimo 8 caracteres." />
            <Campo etiqueta="Repite la contraseña" type="password" autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
            <Boton type="submit" cargando={cargando} className="w-full">Activar cuenta</Boton>
          </form>
        )}
    </MarcoPublico>
  )
}
