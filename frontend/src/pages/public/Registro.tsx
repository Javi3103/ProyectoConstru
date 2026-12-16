import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, api } from '../../lib/api'
import { MarcoPublico } from '../../components/Shell'
import { Aviso, Boton, Campo, mensajeDe } from '../../components/ui'
import type { Mensaje } from '../../types'

export default function Registro() {
  const [f, setF] = useState({ nombres: '', apellidos: '', correo: '', telefono: '', password: '', confirmar: '' })
  const [consentimiento, setConsentimiento] = useState(false)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [hecho, setHecho] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  function validar() {
    const e: Record<string, string> = {}
    if (!f.nombres.trim()) e.nombres = 'Escribe tus nombres.'
    if (!f.apellidos.trim()) e.apellidos = 'Escribe tus apellidos.'
    if (!/^\S+@\S+\.\S+$/.test(f.correo)) e.correo = 'Escribe un correo válido.'
    if (f.password.length < 8) e.password = 'Usa al menos 8 caracteres.'
    if (f.confirmar !== f.password) e.confirmar = 'Las contraseñas no coinciden.'
    if (!consentimiento) e.consentimiento = 'Necesitamos tu autorización para analizar tu voz.'
    setErrores(e)
    return Object.keys(e).length === 0
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    if (!validar()) return
    setCargando(true); setError(null)
    try {
      const r = await api<Mensaje>('/api/auth/register', {
        body: { nombres: f.nombres.trim(), apellidos: f.apellidos.trim(), correo: f.correo.trim(), telefono: f.telefono.trim() || null, password: f.password, consentimientoVoz: true },
      })
      setHecho(r.mensaje)
    } catch (err) {
      setError(mensajeDe(err))
      if (err instanceof ApiError && err.campos) setErrores(err.campos)
    } finally {
      setCargando(false)
    }
  }

  if (hecho) {
    return (
      <MarcoPublico titulo="Revisa tu correo" descripcion={`Enviamos un enlace de verificación a ${f.correo}. El enlace vence en 24 horas.`}>
        <Aviso tipo="exito">{hecho}</Aviso>
        <Link to="/login" className="mt-6 inline-block font-semibold text-petroleo hover:underline">Ir a iniciar sesión</Link>
      </MarcoPublico>
    )
  }

  return (
    <MarcoPublico titulo="Crea tu cuenta" descripcion="La cuenta es de postulante. Los reclutadores entran por invitación.">
      <form onSubmit={enviar} className="space-y-4" noValidate>
        {error && <Aviso>{error}</Aviso>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombres" autoComplete="given-name" value={f.nombres} onChange={set('nombres')} error={errores.nombres} />
          <Campo etiqueta="Apellidos" autoComplete="family-name" value={f.apellidos} onChange={set('apellidos')} error={errores.apellidos} />
        </div>
        <Campo etiqueta="Correo" type="email" autoComplete="email" value={f.correo} onChange={set('correo')} error={errores.correo} />
        <Campo etiqueta="Teléfono (opcional)" type="tel" autoComplete="tel" maxLength={15} value={f.telefono} onChange={set('telefono')} error={errores.telefono} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} error={errores.password} ayuda="Mínimo 8 caracteres." />
        <Campo etiqueta="Repite la contraseña" type="password" autoComplete="new-password" value={f.confirmar} onChange={set('confirmar')} error={errores.confirmar} />
        <div>
          <label className="flex items-start gap-3 text-[15px]">
            <input type="checkbox" checked={consentimiento} onChange={(e) => setConsentimiento(e.target.checked)} className="mt-1 size-5 accent-petroleo" />
            <span>Autorizo que se grabe y transcriba mi voz para analizar mis respuestas. El audio se borra después del análisis o a las 24 horas.</span>
          </label>
          {errores.consentimiento && <p className="mt-1 text-sm text-peligro">{errores.consentimiento}</p>}
        </div>
        <Boton type="submit" cargando={cargando} className="w-full">Crear cuenta</Boton>
      </form>
      <p className="mt-6 text-center text-suave">
        ¿Ya tienes cuenta? <Link to="/login" className="font-semibold text-petroleo hover:underline">Inicia sesión</Link>
      </p>
    </MarcoPublico>
  )
}
