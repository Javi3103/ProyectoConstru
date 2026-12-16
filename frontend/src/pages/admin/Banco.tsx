import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { api } from '../../lib/api'
import { etiquetaNivel, fmtDuracion } from '../../lib/format'
import { PreguntaForm, type DatosPregunta } from '../../components/PreguntaForm'
import { Aviso, Boton, Campo, Cargando, Dialogo, Encabezado, Estado, Paginacion, Selector, Vacio, cx, mensajeDe, useApi } from '../../components/ui'
import type { Page, Pregunta, Tipo } from '../../types'

export default function Banco() {
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const [filtros, setFiltros] = useState({ tipo: '', nivel: '', estado: '', q: '' })
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const lista = useApi<Page<Pregunta>>('/api/banco/preguntas', { query: { ...filtros, page, size: 10 } }, [filtros.tipo, filtros.nivel, filtros.estado, filtros.q, page])
  const [editando, setEditando] = useState<Pregunta | 'nueva' | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { setFiltros((f) => ({ ...f, q })); setPage(0) }, 400)
    return () => clearTimeout(t)
  }, [q])

  const filtrar = (k: 'tipo' | 'nivel' | 'estado') => (e: React.ChangeEvent<HTMLSelectElement>) => { setFiltros({ ...filtros, [k]: e.target.value }); setPage(0) }

  async function guardar(d: DatosPregunta) {
    const body = { idTipo: d.idTipo, enunciado: d.enunciado, nivel: d.nivel, conceptos: d.conceptos, tiempoMinSeg: d.tiempoMinSeg, tiempoMaxSeg: d.tiempoMaxSeg }
    if (editando === 'nueva') await api('/api/banco/preguntas', { body })
    else if (editando) await api(`/api/banco/preguntas/${editando.id}`, { method: 'PUT', body })
    setAviso({ tipo: 'exito', texto: editando === 'nueva' ? 'Pregunta creada.' : 'Pregunta actualizada.' })
    setEditando(null)
    lista.recargar()
  }

  async function cambiarEstado(p: Pregunta) {
    const accion = p.estado === 'activa' ? 'desactivar' : 'activar'
    setOcupado(p.id); setAviso(null)
    try {
      await api(`/api/banco/preguntas/${p.id}/${accion}`, { method: 'PATCH' })
      setAviso({ tipo: 'exito', texto: accion === 'activar' ? 'Pregunta activada.' : 'Pregunta desactivada. Ya no aparecerá en las prácticas.' })
      lista.recargar()
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeDe(e) })
    } finally {
      setOcupado(null)
    }
  }

  return (
    <>
      <Encabezado
        titulo="Banco de preguntas"
        descripcion="Las preguntas activas son las que reciben los postulantes al practicar."
        acciones={<Boton onClick={() => setEditando('nueva')}><Plus className="size-4" aria-hidden /> Nueva pregunta</Boton>}
      />
      {aviso && <div className="mb-4"><Aviso tipo={aviso.tipo} onCerrar={() => setAviso(null)}>{aviso.texto}</Aviso></div>}

      <div className="mb-5 grid gap-3 rounded-xl border border-linea bg-superficie p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Campo etiqueta="Buscar" type="search" placeholder="Texto de la pregunta" value={q} onChange={(e) => setQ(e.target.value)} />
        <Selector etiqueta="Tipo" value={filtros.tipo} onChange={filtrar('tipo')}>
          <option value="">Todos</option>
          {tipos.data?.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </Selector>
        <Selector etiqueta="Nivel" value={filtros.nivel} onChange={filtrar('nivel')}>
          <option value="">Todos</option>
          <option value="basico">Básico</option>
          <option value="intermedio">Intermedio</option>
          <option value="avanzado">Avanzado</option>
        </Selector>
        <Selector etiqueta="Estado" value={filtros.estado} onChange={filtrar('estado')}>
          <option value="">Todos</option>
          <option value="activa">Activa</option>
          <option value="desactivada">Desactivada</option>
        </Selector>
      </div>

      {lista.cargando && !lista.data ? <Cargando /> : lista.error ? <Aviso>{lista.error}</Aviso> : lista.data && (
        lista.data.content.length === 0 ? <Vacio titulo="No hay preguntas con estos filtros" /> : (
          <>
            <ul className={cx('space-y-3', lista.cargando && 'opacity-60')}>
              {lista.data.content.map((p) => (
                <li key={p.id} className={cx('rounded-xl border border-linea bg-superficie p-5', p.estado === 'desactivada' && 'bg-superficie/60')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-suave">{p.tipo.nombre} · {etiquetaNivel(p.nivel)} · <span className="num">{fmtDuracion(p.tiempoMinSeg)} a {fmtDuracion(p.tiempoMaxSeg)}</span></p>
                      <p className={cx('mt-1 text-lg font-semibold', p.estado === 'desactivada' && 'text-suave')}>{p.enunciado}</p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {p.conceptos.map((c) => <li key={c} className="rounded-full bg-lienzo px-2.5 py-0.5 text-sm">{c}</li>)}
                      </ul>
                    </div>
                    <div className="flex items-center gap-2">
                      <Estado estado={p.estado} />
                      <Boton variante="secundario" onClick={() => setEditando(p)}>Editar</Boton>
                      <Boton variante="fantasma" cargando={ocupado === p.id} onClick={() => cambiarEstado(p)}>{p.estado === 'activa' ? 'Desactivar' : 'Activar'}</Boton>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <Paginacion page={lista.data.page} totalPages={lista.data.totalPages} onPage={setPage} />
          </>
        )
      )}

      <Dialogo abierto={editando !== null} titulo={editando === 'nueva' ? 'Nueva pregunta' : 'Editar pregunta'} onCerrar={() => setEditando(null)}>
        {editando !== null && tipos.data && (
          <PreguntaForm
            tipos={tipos.data}
            modo="pregunta"
            textoEnviar={editando === 'nueva' ? 'Crear pregunta' : 'Guardar cambios'}
            inicial={editando === 'nueva' ? undefined : { idTipo: editando.tipo.id, enunciado: editando.enunciado, nivel: editando.nivel, conceptos: editando.conceptos, tiempoMinSeg: editando.tiempoMinSeg, tiempoMaxSeg: editando.tiempoMaxSeg }}
            onEnviar={guardar}
            onCancelar={() => setEditando(null)}
          />
        )}
      </Dialogo>
    </>
  )
}
