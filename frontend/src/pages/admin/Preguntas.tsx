import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { etiquetaNivel } from '../../lib/format'
import { CamposPregunta, NIVELES, validarPregunta, type DatosPregunta } from '../../components/CamposPregunta'
import { Aviso, Boton, Campo, Cargando, Encabezado, Estado, Modal, Paginacion, TipoBadge, Vacio, cx, mensajeDe, parsearConceptos, useApi } from '../../components/ui'
import type { EstadisticasBanco, Page, Pregunta, Tipo } from '../../types'

const TAMANO = 10

export default function Preguntas() {
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const stats = useApi<EstadisticasBanco>('/api/banco/estadisticas')
  const [f, setF] = useState({ tipo: '', nivel: '', estado: 'activa', q: '' })
  const [texto, setTexto] = useState('')
  const [page, setPage] = useState(0)
  const lista = useApi<Page<Pregunta>>('/api/banco/preguntas', { query: { ...f, page, size: TAMANO } }, [f.tipo, f.nivel, f.estado, f.q, page])
  const [editando, setEditando] = useState<Pregunta | 'nueva' | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { setF((x) => ({ ...x, q: texto.trim() })); setPage(0) }, 350)
    return () => clearTimeout(t)
  }, [texto])

  const activasPorTipo = new Map((stats.data?.preguntasActivasPorTipo ?? []).map((c) => [c.tipo, c.cantidad]))
  const totalActivas = [...activasPorTipo.values()].reduce((a, b) => a + b, 0)

  async function cambiarEstado(p: Pregunta) {
    const retirar = p.estado === 'activa'
    if (retirar && !confirm(`¿Deseas retirar esta pregunta del banco? Dejará de presentarse a los postulantes.\n\n"${p.enunciado}"`)) return
    setOcupado(p.id); setAviso(null)
    try {
      await api(`/api/banco/preguntas/${p.id}/${retirar ? 'desactivar' : 'activar'}`, { method: 'PATCH' })
      setAviso({ tipo: 'success', texto: retirar ? 'Pregunta retirada del banco.' : 'Pregunta reactivada en el banco.' })
      lista.recargar(); stats.recargar()
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeDe(e) })
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div style={{ maxWidth: 1100 }}>
      <Encabezado
        titulo="Banco de Preguntas"
        descripcion="Crea, modifica o retira preguntas que se presentan a los postulantes durante la práctica."
        acciones={<Boton onClick={() => setEditando('nueva')}>+ Nueva pregunta</Boton>}
      />
      {aviso && <Aviso tipo={aviso.tipo} onCerrar={() => setAviso(null)}>{aviso.texto}</Aviso>}

      <div className="card" style={{ padding: '1rem', marginBottom: '1.5rem' }}>
        <div className="filter-bar">
          <div className="filter-group" style={{ flex: 1, maxWidth: 560 }}>
            <label className="sr-only" htmlFor="buscador">Buscar</label>
            <input id="buscador" type="search" className="form-input" placeholder="Buscar por palabra clave o tecnología..." value={texto} onChange={(e) => setTexto(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
            <label className="sr-only" htmlFor="nivel">Nivel</label>
            <select id="nivel" className="form-select" style={{ width: 160 }} value={f.nivel} onChange={(e) => { setF({ ...f, nivel: e.target.value }); setPage(0) }}>
              <option value="">Todos los niveles</option>
              {NIVELES.map((n) => <option key={n.valor} value={n.valor}>{n.texto}</option>)}
            </select>
            <label className="sr-only" htmlFor="estado">Estado</label>
            <select id="estado" className="form-select" style={{ width: 140 }} value={f.estado} onChange={(e) => { setF({ ...f, estado: e.target.value }); setPage(0) }}>
              <option value="activa">Activas</option>
              <option value="desactivada">Retiradas</option>
              <option value="">Todas</option>
            </select>
          </div>
          <div className="filter-group" role="group" aria-label="Categoría">
            <button className={cx('btn btn-sm', !f.tipo ? 'btn-dark' : 'btn-outline')} aria-pressed={!f.tipo} onClick={() => { setF({ ...f, tipo: '' }); setPage(0) }}>
              Todas{stats.data ? ` (${totalActivas})` : ''}
            </button>
            {tipos.data?.map((t) => (
              <button key={t.id} className={cx('btn btn-sm', f.tipo === t.id ? 'btn-dark' : 'btn-outline')} aria-pressed={f.tipo === t.id} onClick={() => { setF({ ...f, tipo: t.id }); setPage(0) }}>
                {t.nombre}{activasPorTipo.has(t.nombre) ? ` (${activasPorTipo.get(t.nombre)})` : ''}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card card-flush">
        {lista.error ? <div style={{ padding: '1rem' }}><Aviso>{lista.error}</Aviso></div>
          : !lista.data ? <div style={{ padding: '0 1.5rem' }}><Cargando /></div>
          : lista.data.content.length === 0 ? <Vacio titulo="No hay preguntas con estos filtros" />
          : (
            <div style={{ opacity: lista.cargando ? 0.6 : 1 }}>
              <div className="table-container">
                <table className="clean-table">
                  <thead><tr><th style={{ width: 50 }}>#</th><th>Enunciado de la Pregunta</th><th>Categoría</th><th>Nivel</th><th>Conceptos clave</th><th className="actions-cell">Acciones</th></tr></thead>
                  <tbody>
                    {lista.data.content.map((p, i) => (
                      <tr key={p.id} style={p.estado === 'desactivada' ? { opacity: 0.65 } : undefined}>
                        <td><strong>{String(page * TAMANO + i + 1).padStart(2, '0')}</strong></td>
                        <td>
                          <strong>{p.enunciado}</strong>
                          <div className="cell-sub">Tiempo recomendado: {p.tiempoMinSeg} - {p.tiempoMaxSeg} s {p.estado === 'desactivada' && <>· <Estado estado={p.estado} /></>}</div>
                        </td>
                        <td><TipoBadge nombre={p.tipo.nombre} /></td>
                        <td><span className="badge badge-gray">{etiquetaNivel(p.nivel)}</span></td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.conceptos.join(', ')}</td>
                        <td className="actions-cell">
                          <Boton variante="outline" sm onClick={() => setEditando(p)}>Editar</Boton>
                          <Boton variante={p.estado === 'activa' ? 'danger' : 'success'} sm cargando={ocupado === p.id} onClick={() => cambiarEstado(p)}>
                            {p.estado === 'activa' ? 'Retirar' : 'Reactivar'}
                          </Boton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paginacion page={page} size={TAMANO} total={lista.data.totalElements} onPage={setPage} nombre={f.estado === 'activa' ? 'preguntas activas' : 'preguntas'} />
            </div>
          )}
      </div>

      <Modal abierto={editando !== null} titulo={editando === 'nueva' ? 'Nueva Pregunta para el Banco' : 'Editar Pregunta'} onCerrar={() => setEditando(null)} ancho={560}>
        {editando !== null && tipos.data && (
          <FormPregunta
            tipos={tipos.data}
            pregunta={editando === 'nueva' ? null : editando}
            onCancelar={() => setEditando(null)}
            onListo={(m) => { setEditando(null); setAviso({ tipo: 'success', texto: m }); lista.recargar(); stats.recargar() }}
          />
        )}
      </Modal>
    </div>
  )
}

function FormPregunta({ tipos, pregunta, onCancelar, onListo }: { tipos: Tipo[]; pregunta: Pregunta | null; onCancelar: () => void; onListo: (m: string) => void }) {
  const [d, setD] = useState<DatosPregunta>(pregunta
    ? { idTipo: pregunta.tipo.id, enunciado: pregunta.enunciado, nivel: pregunta.nivel, conceptos: pregunta.conceptos.join(', ') }
    : { idTipo: '', enunciado: '', nivel: 'intermedio', conceptos: '' })
  const [tMin, setTMin] = useState(pregunta?.tiempoMinSeg ?? 60)
  const [tMax, setTMax] = useState(pregunta?.tiempoMaxSeg ?? 120)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const err = validarPregunta(d)
    if (tMin < 10 || tMax > 180 || tMin > tMax) err.tiempo = 'Usa tiempos entre 10 y 180 s, con el mínimo menor o igual que el máximo.'
    setErrores(err)
    if (Object.keys(err).length) return
    setCargando(true); setError(null)
    const body = { idTipo: d.idTipo, enunciado: d.enunciado.trim(), nivel: d.nivel, conceptos: parsearConceptos(d.conceptos), tiempoMinSeg: tMin, tiempoMaxSeg: tMax }
    try {
      if (pregunta) await api(`/api/banco/preguntas/${pregunta.id}`, { method: 'PUT', body })
      else await api('/api/banco/preguntas', { body })
      onListo(pregunta ? 'Pregunta actualizada correctamente.' : 'Pregunta guardada en el banco oficial.')
    } catch (err2) {
      setError(mensajeDe(err2))
    } finally {
      setCargando(false)
    }
  }

  return (
    <form onSubmit={guardar} noValidate>
      {error && <Aviso>{error}</Aviso>}
      <CamposPregunta d={d} set={setD} tipos={tipos} errores={errores} etiquetaNivel="Nivel sugerido" />
      <div className="form-row">
        <Campo etiqueta="Tiempo mínimo recomendado (s)" type="number" min={10} max={180} value={tMin} onChange={(e) => setTMin(Number(e.target.value))} error={errores.tiempo} />
        <Campo etiqueta="Tiempo máximo recomendado (s)" type="number" min={10} max={180} value={tMax} onChange={(e) => setTMax(Number(e.target.value))} />
      </div>
      <div className="modal-actions">
        <Boton type="button" variante="outline" onClick={onCancelar}>Cancelar</Boton>
        <Boton type="submit" cargando={cargando}>Guardar pregunta</Boton>
      </div>
    </form>
  )
}
