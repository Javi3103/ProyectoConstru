import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { fmtDuracion, fmtFecha } from '../../lib/format'
import { colorPuntaje } from '../../components/Practica'
import { Aviso, Campo, Cargando, Encabezado, Estado, Paginacion, Selector, Vacio, cx, useApi } from '../../components/ui'
import type { Page, Practica, Tipo } from '../../types'

export default function Historial() {
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const [filtros, setFiltros] = useState({ tipo: '', desde: '', hasta: '', estado: '' })
  const [page, setPage] = useState(0)
  const set = (k: keyof typeof filtros) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setFiltros({ ...filtros, [k]: e.target.value }); setPage(0) }
  const lista = useApi<Page<Practica>>('/api/practicas', { query: { ...filtros, page } }, [filtros.tipo, filtros.desde, filtros.hasta, filtros.estado, page])

  return (
    <>
      <Encabezado titulo="Historial" descripcion="Todas tus prácticas, de la más reciente a la más antigua." />
      <div className="mb-5 grid gap-3 rounded-xl border border-linea bg-superficie p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Selector etiqueta="Tipo" value={filtros.tipo} onChange={set('tipo')}>
          <option value="">Todos</option>
          {tipos.data?.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </Selector>
        <Selector etiqueta="Estado" value={filtros.estado} onChange={set('estado')}>
          <option value="">Todos</option>
          <option value="analizada">Analizada</option>
          <option value="pendiente_analisis">Pendiente de análisis</option>
          <option value="fallida">Fallida</option>
          <option value="grabando">Sin enviar</option>
        </Selector>
        <Campo etiqueta="Desde" type="date" value={filtros.desde} onChange={set('desde')} />
        <Campo etiqueta="Hasta" type="date" value={filtros.hasta} onChange={set('hasta')} />
      </div>

      {lista.cargando && !lista.data ? <Cargando /> : lista.error ? <Aviso>{lista.error}</Aviso> : lista.data && (
        lista.data.content.length === 0 ? (
          <Vacio titulo="No hay prácticas con estos filtros" accion={<Link to="/practicar" className="font-semibold text-petroleo hover:underline">Hacer una práctica</Link>} />
        ) : (
          <>
            <ul className={cx('divide-y divide-linea overflow-hidden rounded-xl border border-linea bg-superficie', lista.cargando && 'opacity-60')}>
              {lista.data.content.map((p) => (
                <li key={p.id_practica}>
                  <Link to={`/practicas/${p.id_practica}`} className="grid grid-cols-[1fr_auto] items-center gap-4 px-4 py-4 hover:bg-lienzo/60 sm:grid-cols-[1fr_120px_80px_auto] sm:px-5">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{p.enunciado_pregunta}</p>
                      <p className="mt-0.5 text-sm text-suave">{p.tipo_nombre} · {fmtFecha(p.fecha_inicio)} · <span className="num">{fmtDuracion(p.duracion_seg)}</span></p>
                    </div>
                    <div className="hidden sm:block"><Estado estado={p.estado} /></div>
                    <p className={cx('num text-right font-titulo text-2xl font-bold', colorPuntaje(p.puntaje_general))}>
                      {p.puntaje_general ?? <span className="sm:hidden"><Estado estado={p.estado} /></span>}
                    </p>
                    <ChevronRight className="hidden size-5 text-suave sm:block" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <Paginacion page={lista.data.page} totalPages={lista.data.totalPages} onPage={setPage} />
          </>
        )
      )}
    </>
  )
}
