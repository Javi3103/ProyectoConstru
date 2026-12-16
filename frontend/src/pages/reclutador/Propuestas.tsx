import { useState } from 'react'
import { Plus } from 'lucide-react'
import { api } from '../../lib/api'
import { etiquetaNivel, fmtFecha } from '../../lib/format'
import { PreguntaForm, type DatosPregunta } from '../../components/PreguntaForm'
import { Aviso, Boton, Cargando, Dialogo, Encabezado, Estado, Paginacion, Selector, Vacio, useApi } from '../../components/ui'
import type { Page, Propuesta, Tipo } from '../../types'

export default function Propuestas() {
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const [estado, setEstado] = useState('')
  const [page, setPage] = useState(0)
  const lista = useApi<Page<Propuesta>>('/api/banco/propuestas/mias', { query: { estado, page } }, [estado, page])
  const [editando, setEditando] = useState<Propuesta | 'nueva' | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  async function guardar(d: DatosPregunta) {
    const body = { idTipo: d.idTipo, enunciado: d.enunciado, nivel: d.nivel, conceptos: d.conceptos, justificacion: d.justificacion }
    if (editando === 'nueva') await api('/api/banco/propuestas', { body })
    else if (editando) await api(`/api/banco/propuestas/${editando.id}`, { method: 'PUT', body })
    setOk(editando === 'nueva' ? 'Propuesta enviada. Un administrador la revisará.' : 'Propuesta actualizada.')
    setEditando(null)
    lista.recargar()
  }

  return (
    <>
      <Encabezado
        titulo="Mis propuestas"
        descripcion="Propón preguntas para el banco. Un administrador las aprueba o las rechaza con una nota."
        acciones={<Boton onClick={() => setEditando('nueva')}><Plus className="size-4" aria-hidden /> Proponer pregunta</Boton>}
      />
      {ok && <div className="mb-4"><Aviso tipo="exito" onCerrar={() => setOk(null)}>{ok}</Aviso></div>}
      <Selector etiqueta="Estado" value={estado} onChange={(e) => { setEstado(e.target.value); setPage(0) }} className="mb-5 max-w-60">
        <option value="">Todas</option>
        <option value="en_revision">En revisión</option>
        <option value="aprobada">Aprobadas</option>
        <option value="rechazada">Rechazadas</option>
      </Selector>

      {lista.cargando && !lista.data ? <Cargando /> : lista.error ? <Aviso>{lista.error}</Aviso> : lista.data && (
        lista.data.content.length === 0 ? (
          <Vacio titulo="Aún no tienes propuestas" accion={<Boton onClick={() => setEditando('nueva')}>Proponer tu primera pregunta</Boton>}>
            Las preguntas aprobadas pasan al banco y los postulantes las responden en sus prácticas.
          </Vacio>
        ) : (
          <>
            <ul className="space-y-3">
              {lista.data.content.map((p) => (
                <li key={p.id} className="rounded-xl border border-linea bg-superficie p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-suave">{p.tipo.nombre} · {etiquetaNivel(p.nivel)} · enviada {fmtFecha(p.fechaEnvio)}</p>
                      <p className="mt-1 text-lg font-semibold">{p.enunciado}</p>
                      <p className="mt-2 text-sm text-suave">Conceptos: {p.conceptos.join(', ')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Estado estado={p.estado} />
                      {p.estado === 'en_revision' && <Boton variante="secundario" onClick={() => setEditando(p)}>Editar</Boton>}
                    </div>
                  </div>
                  {p.notaRevision && (
                    <p className="mt-3 rounded-lg bg-lienzo px-3 py-2 text-[15px]"><span className="font-semibold">Nota del administrador:</span> {p.notaRevision}</p>
                  )}
                </li>
              ))}
            </ul>
            <Paginacion page={lista.data.page} totalPages={lista.data.totalPages} onPage={setPage} />
          </>
        )
      )}

      <Dialogo abierto={editando !== null} titulo={editando === 'nueva' ? 'Proponer pregunta' : 'Editar propuesta'} onCerrar={() => setEditando(null)}>
        {editando !== null && tipos.data && (
          <PreguntaForm
            tipos={tipos.data}
            modo="propuesta"
            textoEnviar={editando === 'nueva' ? 'Enviar propuesta' : 'Guardar cambios'}
            inicial={editando === 'nueva' ? undefined : { idTipo: editando.tipo.id, enunciado: editando.enunciado, nivel: editando.nivel, conceptos: editando.conceptos, justificacion: editando.justificacion }}
            onEnviar={guardar}
            onCancelar={() => setEditando(null)}
          />
        )}
      </Dialogo>
    </>
  )
}
