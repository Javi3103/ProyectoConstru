import { useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { Aviso, Boton, Campo, Cargando, Encabezado, Tarjeta, cx, mensajeDe, useApi } from '../../components/ui'
import type { Muletilla } from '../../types'

export default function Muletillas() {
  const lista = useApi<Muletilla[]>('/api/analisis/muletillas')
  const [palabra, setPalabra] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const [ocupado, setOcupado] = useState<string | null>(null)

  async function agregar(e: FormEvent) {
    e.preventDefault()
    if (!palabra.trim()) return
    setCargando(true); setError(null)
    try {
      const m = await api<Muletilla>('/api/analisis/muletillas', { body: { palabra: palabra.trim().toLowerCase() } })
      lista.setData([...(lista.data ?? []), m])
      setPalabra('')
    } catch (err) { setError(mensajeDe(err)) }
    finally { setCargando(false) }
  }

  async function alternar(m: Muletilla) {
    setOcupado(m.id_muletilla); setError(null)
    try {
      const n = await api<Muletilla>(`/api/analisis/muletillas/${m.id_muletilla}`, { method: 'PATCH', body: { activa: !m.activa } })
      lista.setData((lista.data ?? []).map((x) => (x.id_muletilla === n.id_muletilla ? n : x)))
    } catch (err) { setError(mensajeDe(err)) }
    finally { setOcupado(null) }
  }

  const ordenadas = [...(lista.data ?? [])].sort((a, b) => Number(b.activa) - Number(a.activa) || a.palabra.localeCompare(b.palabra))

  return (
    <>
      <Encabezado titulo="Muletillas" descripcion="Palabras y expresiones que el análisis cuenta como muletillas. Los cambios aplican a los análisis nuevos." />
      <Tarjeta className="mb-6 max-w-xl">
        <form onSubmit={agregar} className="flex flex-wrap items-end gap-3">
          <Campo etiqueta="Nueva muletilla" maxLength={30} value={palabra} onChange={(e) => setPalabra(e.target.value)} className="min-w-56 flex-1" placeholder="por ejemplo: digamos" />
          <Boton type="submit" cargando={cargando} disabled={!palabra.trim()}>Agregar</Boton>
        </form>
      </Tarjeta>
      {error && <div className="mb-4"><Aviso>{error}</Aviso></div>}
      {lista.cargando ? <Cargando /> : lista.error ? <Aviso>{lista.error}</Aviso> : (
        <ul className="flex flex-wrap gap-2.5">
          {ordenadas.map((m) => (
            <li key={m.id_muletilla}>
              <button
                onClick={() => alternar(m)}
                disabled={ocupado === m.id_muletilla}
                aria-pressed={m.activa}
                title={m.activa ? 'Activa: clic para desactivar' : 'Inactiva: clic para activar'}
                className={cx(
                  'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[15px] font-medium transition-colors',
                  m.activa ? 'border-resaltador bg-resaltador-claro hover:bg-resaltador/40' : 'border-linea bg-superficie text-suave line-through hover:border-tinta/30',
                )}
              >
                {m.palabra}
                <span className="sr-only">{m.activa ? '(activa)' : '(inactiva)'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm text-suave">Las resaltadas se detectan; las tachadas están desactivadas. Pulsa una para cambiarla.</p>
    </>
  )
}
