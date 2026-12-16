import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { rutaInicio, useAuth } from '../../auth/AuthContext'
import { API_URL, ApiError, api } from '../../lib/api'
import { MarcoPublico } from '../../components/Shell'
import { Aviso, Boton, Campo, mensajeDe } from '../../components/ui'
import type { LoginResponse } from '../../types'

export default function Login() {
  const { usuario, iniciar, aviso, limpiarAviso } = useAuth()
  const nav = useNavigate()
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sinConexion, setSinConexion] = useState(false)
  const [sinVerificar, setSinVerificar] = useState(false)
  const [reenviado, setReenviado] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  if (usuario) return <Navigate to={rutaInicio(usuario)} replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setCargando(true); setError(null); setSinConexion(false); setSinVerificar(false); setReenviado(null); limpiarAviso()
    try {
      const r = await api<LoginResponse>('/api/auth/login', { body: { correo, password } })
      iniciar(r)
      nav(rutaInicio(r.usuario), { replace: true })
    } catch (err) {
      setError(mensajeDe(err))
      if (err instanceof ApiError) {
        setSinConexion(err.status === 0)
        setSinVerificar(err.status === 403 && /verific/i.test(err.message))
      }
    } finally {
      setCargando(false)
    }
  }

  async function reenviar() {
    try {
      const r = await api<{ mensaje: string }>('/api/auth/resend-verification', { body: { correo } })
      setReenviado(r.mensaje); setError(null); setSinVerificar(false)
    } catch (err) { setError(mensajeDe(err)) }
  }

  return (
    <MarcoPublico titulo="Inicia sesión" descripcion="Entra con el correo con el que te registraste.">
      <form onSubmit={enviar} className="space-y-4" noValidate>
        {aviso && <Aviso tipo="info" onCerrar={limpiarAviso}>{aviso}</Aviso>}
        {reenviado && <Aviso tipo="exito">{reenviado}</Aviso>}
        {error && (
          <Aviso>
            {error}
            {sinConexion && (
              <> Abre <a href={API_URL} target="_blank" rel="noreferrer" className="font-semibold underline">{API_URL}</a>, acepta el certificado y vuelve a intentarlo.</>
            )}
            {sinVerificar && (
              <> <button type="button" onClick={reenviar} className="font-semibold underline">Reenviar el correo de verificación</button></>
            )}
          </Aviso>
        )}
        <Campo etiqueta="Correo" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <Boton type="submit" cargando={cargando} className="w-full" disabled={!correo || !password}>Iniciar sesión</Boton>
      </form>
      <p className="mt-6 text-center text-suave">
        ¿Aún no tienes cuenta? <Link to="/registro" className="font-semibold text-petroleo hover:underline">Regístrate como postulante</Link>
      </p>
    </MarcoPublico>
  )
}
