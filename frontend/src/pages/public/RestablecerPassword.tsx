import { useState, type FormEvent } from 'react'
import { CircleCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { CabeceraAuth, MarcoAuth } from '../../components/Shell'
import { Requisitos, passwordSegura } from '../../components/Requisitos'
import { Aviso, Boton, Campo, mensajeDe } from '../../components/ui'

/** Paso 2 de "Olvidé mi contraseña": se abre desde el enlace del correo y define la contraseña nueva. */
export default function RestablecerPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [listo, setListo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!passwordSegura(password)) return setError('La contraseña no cumple los requisitos de seguridad.')
    if (password !== confirmar) return setError('Las contraseñas no coinciden.')
    setCargando(true); setError(null)
    try {
      await api('/api/auth/reset-password', { body: { token, password } })
      setListo(true)
    } catch (err) {
      setError(mensajeDe(err))
    } finally {
      setCargando(false)
    }
  }

  return (
    <MarcoAuth pie={{ a: '/login', texto: '← Volver al inicio de sesión' }}>
      <div className="auth-card" style={{ maxWidth: 480 }}>
        {!token ? (
          <>
            <Aviso>El enlace no tiene código de recuperación. Ábrelo de nuevo desde el correo.</Aviso>
            <Link to="/recuperar-password" className="btn btn-primary btn-block">Pedir un enlace nuevo</Link>
          </>
        ) : listo ? (
          <div style={{ textAlign: 'center' }}>
            <div className="status-icon-circle status-icon-info" aria-hidden><CircleCheck size={28} /></div>
            <CabeceraAuth titulo="Contraseña actualizada" descripcion="Tu contraseña se cambió correctamente. Ya puedes iniciar sesión con la nueva." />
            <Link to="/login" className="btn btn-primary btn-block">Ir a iniciar sesión</Link>
          </div>
        ) : (
          <>
            <CabeceraAuth titulo="Crea una contraseña nueva" descripcion="Elige una contraseña segura que no hayas usado antes." />
            {error && (
              <Aviso>
                {error}
                {/vencid|venci|utilizad|inválid/i.test(error) && <> <Link to="/recuperar-password" className="link">Pedir un enlace nuevo</Link></>}
              </Aviso>
            )}
            <form onSubmit={enviar} noValidate>
              <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres"
                value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
              <Campo etiqueta="Confirmar contraseña" type="password" autoComplete="new-password" placeholder="Repite la contraseña"
                value={confirmar} onChange={(e) => setConfirmar(e.target.value)}
                error={confirmar && confirmar !== password ? 'Las contraseñas no coinciden.' : undefined} />
              <Requisitos password={password} />
              <Boton type="submit" className="btn-block" style={{ padding: '0.75rem' }} cargando={cargando}
                disabled={!passwordSegura(password) || password !== confirmar}>
                Guardar contraseña nueva
              </Boton>
            </form>
          </>
        )}
      </div>
    </MarcoAuth>
  )
}
