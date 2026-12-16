import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { MarcoPublico } from '../../components/Shell'
import { Aviso, Cargando, mensajeDe } from '../../components/ui'
import type { Mensaje } from '../../types'

export default function Verificar() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null)
  const hecho = useRef(false)

  useEffect(() => {
    if (!token || hecho.current) return
    hecho.current = true
    api<Mensaje>('/api/auth/verify', { query: { token } })
      .then((r) => setEstado({ ok: true, texto: r.mensaje }))
      .catch((e) => setEstado({ ok: false, texto: mensajeDe(e) }))
  }, [token])

  return (
    <MarcoPublico titulo="Verificación de correo">
      {!token ? (
        <Aviso>El enlace no tiene código de verificación. Ábrelo de nuevo desde el correo.</Aviso>
      ) : !estado ? (
        <Cargando texto="Verificando tu correo…" />
      ) : (
        <Aviso tipo={estado.ok ? 'exito' : 'error'}>{estado.texto}</Aviso>
      )}
      <Link to="/login" className="mt-6 inline-block font-semibold text-petroleo hover:underline">Ir a iniciar sesión</Link>
    </MarcoPublico>
  )
}
