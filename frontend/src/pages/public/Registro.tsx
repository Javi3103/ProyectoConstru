import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, api } from '../../lib/api'
import { CabeceraAuth, MarcoAuth } from '../../components/Shell'
import { Aviso, Boton, Campo, mensajeDe } from '../../components/ui'
import fondoRegistro from '../../assets/fondo-registro.png'

export default function Registro() {
  const nav = useNavigate()
  const [f, setF] = useState({ nombres: '', apellidos: '', correo: '', password: '' })
  const [acepto, setAcepto] = useState(false)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    const e: Record<string, string> = {}
    if (!f.nombres.trim()) e.nombres = 'Escribe tus nombres.'
    if (!f.apellidos.trim()) e.apellidos = 'Escribe tus apellidos.'
    if (!/^\S+@\S+\.\S+$/.test(f.correo.trim())) e.correo = 'Escribe un correo válido.'
    if (f.password.length < 8) e.password = 'La contraseña debe tener al menos 8 caracteres.'
    if (!acepto) e.acepto = 'Debes aceptar el tratamiento de tus datos de voz para poder practicar.'
    setErrores(e)
    if (Object.keys(e).length) return
    setCargando(true); setError(null)
    try {
      await api('/api/auth/register', {
        body: { nombres: f.nombres.trim(), apellidos: f.apellidos.trim(), correo: f.correo.trim(), password: f.password, consentimientoVoz: true },
      })
      nav('/revisa-correo', { state: { correo: f.correo.trim() } })
    } catch (err) {
      setError(mensajeDe(err))
      if (err instanceof ApiError && err.campos) setErrores(err.campos)
    } finally {
      setCargando(false)
    }
  }

  return (
    <MarcoAuth fondo={fondoRegistro} fraseArriba>
      <div className="auth-card">
        <CabeceraAuth titulo="Crear Cuenta" descripcion="Regístrate para comenzar a practicar entrevistas" />
        {error && <Aviso>{error}</Aviso>}
        <form onSubmit={enviar} noValidate>
          <div className="form-row">
            <Campo etiqueta="Nombres" autoComplete="given-name" placeholder="Ej. Mateo" value={f.nombres} onChange={set('nombres')} error={errores.nombres} />
            <Campo etiqueta="Apellidos" autoComplete="family-name" placeholder="Ej. Llumigusin" value={f.apellidos} onChange={set('apellidos')} error={errores.apellidos} />
          </div>
          <Campo etiqueta="Correo electrónico" type="email" autoComplete="email" placeholder="postulante@espe.edu.ec" value={f.correo} onChange={set('correo')} error={errores.correo} />
          <Campo etiqueta="Contraseña" type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres" value={f.password} onChange={set('password')} error={errores.password} />
          <div className="form-group">
            <label className="check-label">
              <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
              <span>Acepto los términos de servicio y el tratamiento de datos de voz. El audio se elimina después del análisis o a las 24 horas.</span>
            </label>
            {errores.acepto && <div className="field-error">{errores.acepto}</div>}
          </div>
          <Boton type="submit" className="btn-block" style={{ padding: '0.7rem', marginTop: '0.5rem' }} cargando={cargando}>Crear cuenta</Boton>
        </form>
        <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          ¿Ya tienes cuenta? <Link to="/login" className="link">Inicia sesión</Link>
        </div>
      </div>
    </MarcoAuth>
  )
}
