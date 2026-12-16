import { useState } from 'react'
import { api } from '../../lib/api'
import { etiquetaNivel, fmtFecha } from '../../lib/format'
import { AreaTexto, Aviso, Boton, Cargando, Dialogo, Encabezado, Estado, Paginacion, Vacio, cx, mensajeDe, useApi } from '../../components/ui'
import type { Page, Propuesta } from '../../types'

const PESTANAS = [
  { valor: 'en_revision', texto: 'En revisión' },
  { valor: 'aprobada', texto: 'Aprobadas' },
  { valor: 'rechazada', texto: 'Rechazadas' },
]

export default function Moderacion() {
  const [estado, setEstado] = useState('en_revision')
  const [page, setPage] = useState(0)
  const lista = useApi<Page<Propuesta>>('/api/banco/propuestas', { query: { estado, page } }, [estado, page])
  const [rechazando, setRechazando] = useState<Propuesta | null>(null)
  const [nota, setNota] = useState('')
  const [errorNota, setErrorNota] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  async function aprobar(p: Propuesta) {
    setOcupado(p.id); setAviso(null)
    try {
      await api(`/api/banco/propuestas/${p.id}/aprobar`, { method: 'POST' })
      setAviso({ tipo: 'exito', texto: 'Propuesta aprobada. La pregunta ya está activa en el banco.' })
      lista.recargar()
    } catch (e) { setAviso({ tipo: 'error', texto: mensajeDe(e) }) }
    finally { setOcupado(null) }
  }

  async function rechazar() {
    if (!rechazando) return
    if (!nota.trim()) return setErrorNota('Escribe una nota para el reclutador: es obligatoria al rechazar.')
    setOcupado(rechazando.id); setErrorNota(null)
    try {
      await api(`/api/banco/propuestas/${rechazando.id}/rechazar`, { body: { nota: nota.trim() } })
      setAviso({ tipo: 'exito', texto: 'Propuesta rechazada. El reclutador verá tu nota.' })
      setRechazando(null); setNota('')
      lista.recargar()
    } catch (e) { setErrorNota(mensajeDe(e)) }
    finally { setOcupado(null) }
  }

  return (
    <>
      <Encabezado titulo="Moderación de propuestas" descripcion="Aprobar una propuesta la publica en el banco. Para rechazarla hace falta una nota." />
      {aviso && <div className="mb-4"><Aviso tipo={aviso.tipo} onCerrar={() => setAviso(null)}>{aviso.texto}</Aviso></div>}

      <div role="tablist" aria-label="Estado de las propuestas" className="mb-5 inline-flex rounded-lg border border-linea bg-superficie p-1">
        {PESTANAS.map((t) => (
          <button
            key={t.valor}
            role="tab"
            aria-selected={estado === t.valor}
            onClick={() => { setEstado(t.valor); setPage(0) }}
            className={cx('min-h-10 rounded-md px-4 text-sm font-semibold transition-colors', estado === t.valor ? 'bg-tinta text-white' : 'text-suave hover:text-tinta')}
          >
            {t.texto}
          </button>
        ))}
      </div>

      {lista.cargando && !lista.data ? <Cargando /> : lista.error ? <Aviso>{lista.error}</Aviso> : lista.data && (
        lista.data.content.length === 0 ? (
          <Vacio titulo={estado === 'en_revision' ? 'No hay propuestas por revisar' : 'No hay propuestas en este estado'} />
        ) : (
          <>
            <ul className={cx('space-y-3', lista.cargando && 'opacity-60')}>
              {lista.data.content.map((p) => (
                <li key={p.id} className="rounded-xl border border-linea bg-superficie p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="text-sm text-suave">{p.tipo.nombre} · {etiquetaNivel(p.nivel)} · enviada {fmtFecha(p.fechaEnvio)}</p>
                    <Estado estado={p.estado} />
                  </div>
                  <p className="mt-1 text-lg font-semibold">{p.enunciado}</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {p.conceptos.map((c) => <li key={c} className="rounded-full bg-lienzo px-2.5 py-0.5 text-sm">{c}</li>)}
                  </ul>
                  <p className="mt-3 max-w-[72ch] text-[15px]"><span className="font-semibold">Justificación:</span> {p.justificacion}</p>
                  {p.notaRevision && <p className="mt-2 text-[15px] text-suave"><span className="font-semibold">Nota:</span> {p.notaRevision}</p>}
                  {p.estado === 'en_revision' && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Boton cargando={ocupado === p.id} onClick={() => aprobar(p)}>Aprobar y publicar</Boton>
                      <Boton variante="secundario" disabled={ocupado === p.id} onClick={() => { setRechazando(p); setNota(''); setErrorNota(null) }}>Rechazar</Boton>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <Paginacion page={lista.data.page} totalPages={lista.data.totalPages} onPage={setPage} />
          </>
        )
      )}

      <Dialogo abierto={!!rechazando} titulo="Rechazar propuesta" onCerrar={() => setRechazando(null)}>
        {rechazando && (
          <div className="space-y-4">
            <p className="text-suave">{rechazando.enunciado}</p>
            <AreaTexto etiqueta="Nota para el reclutador" value={nota} onChange={(e) => setNota(e.target.value)} error={errorNota ?? undefined} ayuda="Explica qué cambiar para que la pregunta pueda aprobarse." rows={4} />
            <div className="flex justify-end gap-2">
              <Boton variante="fantasma" onClick={() => setRechazando(null)}>Cancelar</Boton>
              <Boton variante="peligro" cargando={ocupado === rechazando.id} onClick={rechazar}>Rechazar propuesta</Boton>
            </div>
          </div>
        )}
      </Dialogo>
    </>
  )
}
