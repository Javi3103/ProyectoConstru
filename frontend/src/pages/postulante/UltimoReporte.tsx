import { Link, Navigate } from 'react-router-dom'
import { Aviso, Cargando, Encabezado, Vacio, useApi } from '../../components/ui'
import type { Page, Practica } from '../../types'

/** "Último Reporte" del menú: abre la práctica analizada más reciente. */
export default function UltimoReporte() {
  const ult = useApi<Page<Practica>>('/api/practicas', { query: { estado: 'analizada', page: 0 } })
  if (ult.cargando) return <Cargando />
  if (ult.error) return <Aviso>{ult.error}</Aviso>
  const p = ult.data?.content[0]
  if (p) return <Navigate to={`/practicas/${p.id_practica}`} replace />
  return (
    <>
      <Encabezado titulo="Último Reporte" />
      <div className="card">
        <Vacio titulo="Aún no tienes reportes" accion={<Link to="/simulador" className="btn btn-primary btn-sm">Ir al simulador</Link>}>
          Cuando una práctica sea analizada, su evaluación aparecerá aquí.
        </Vacio>
      </div>
    </>
  )
}
