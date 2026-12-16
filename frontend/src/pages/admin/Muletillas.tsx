import { useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { Aviso, Boton, Cargando, Encabezado, cx, mensajeDe, useApi } from '../../components/ui'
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
  const activas = ordenadas.filter((m) => m.activa).length

  return (
    <div style={{ maxWidth: 900 }}>
      <Encabezado titulo="Catálogo de Muletillas" descripcion="Palabras y expresiones que el análisis cuenta como titubeo. Los cambios aplican a los análisis nuevos." />
      {error && <Aviso>{error}</Aviso>}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <form onSubmit={agregar} className="inline-row" style={{ alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 220, marginBottom: 0 }}>
            <label className="form-label" htmlFor="nueva">Nueva muletilla</label>
            <input id="nueva" className="form-input" maxLength={30} placeholder="Ej. digamos" value={palabra} onChange={(e) => setPalabra(e.target.value)} />
          </div>
          <Boton type="submit" cargando={cargando} disabled={!palabra.trim()}>+ Agregar</Boton>
        </form>
      </div>
      <div className="card">
        <div className="card-header-clean">
          <div>
            <h2 className="card-title">Muletillas registradas</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Pulsa una para activarla o desactivarla. Las tachadas no se detectan.</p>
          </div>
          {lista.data && <span className="badge badge-blue">{activas} activas de {ordenadas.length}</span>}
        </div>
        {lista.cargando ? <Cargando /> : lista.error ? <Aviso>{lista.error}</Aviso> : (
          <div className="inline-row" style={{ gap: '0.5rem' }}>
            {ordenadas.map((m) => (
              <button key={m.id_muletilla} className={cx('pill-toggle', m.activa ? 'pill-on' : 'pill-off')} aria-pressed={m.activa}
                disabled={ocupado === m.id_muletilla} onClick={() => alternar(m)} title={m.activa ? 'Activa: clic para desactivar' : 'Inactiva: clic para activar'}>
                {m.palabra}<span className="sr-only">{m.activa ? ' (activa)' : ' (inactiva)'}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
