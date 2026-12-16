import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { rutaInicio, useAuth } from '../../auth/AuthContext'
import { api } from '../../lib/api'
import { MarcoPublico } from '../../components/Shell'
import { Aviso, Boton, Campo, Encabezado, Tarjeta, mensajeDe } from '../../components/ui'
import type { LoginResponse } from '../../types'

function Formulario({ onListo }: { onListo: (r: LoginResponse) => void }) {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (nueva.length < 8) return setError('La nueva contraseña debe tener al menos 8 caracteres.')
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
    <form onSubmit={enviar} className="space-y-4" noValidate>
      {error && <Aviso>{error}</Aviso>}
      <Campo etiqueta="Contraseña actual" type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} />
      <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} ayuda="Mínimo 8 caracteres y distinta de la actual." />
      <Campo etiqueta="Repite la nueva contraseña" type="password" autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
      <Boton type="submit" cargando={cargando} disabled={!actual || !nueva}>Guardar contraseña</Boton>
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
      <MarcoPublico titulo="Cambia tu contraseña" descripcion="Entraste con una contraseña temporal. Antes de continuar, elige una nueva.">
        <Formulario onListo={onListo} />
        <button onClick={() => salir()} className="mt-6 font-semibold text-petroleo hover:underline">Cerrar sesión</button>
      </MarcoPublico>
    )
  }

  return (
    <>
      <Encabezado titulo="Cambiar contraseña" />
      <Tarjeta className="max-w-lg">
        {listo ? <Aviso tipo="exito">Contraseña actualizada.</Aviso> : <Formulario onListo={onListo} />}
      </Tarjeta>
    </>
  )
}
