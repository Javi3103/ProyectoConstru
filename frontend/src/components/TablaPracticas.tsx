import { Link } from 'react-router-dom'
import { fmtCuando, fmtNum } from '../lib/format'
import { Estado, TipoBadge, colorPuntaje } from './ui'
import type { Practica } from '../types'

/** Tabla de prácticas con las columnas del prototipo (Fecha, Tipo, Pregunta, Velocidad, Muletillas, Puntaje). */
export function TablaPracticas({ practicas, numerar }: { practicas: Practica[]; numerar?: (i: number) => number }) {
  return (
    <div className="table-container">
      <table className="clean-table">
        <thead>
          <tr>
            {numerar && <th>Sesión</th>}
            <th>Fecha</th>
            <th>Tipo</th>
            <th>Pregunta</th>
            <th>Velocidad</th>
            <th>Muletillas</th>
            <th>Puntaje</th>
            <th>Detalle</th>
          </tr>
        </thead>
        <tbody>
          {practicas.map((p, i) => {
            const analizada = p.estado === 'analizada'
            return (
              <tr key={p.id_practica}>
                {numerar && <td><strong>#{numerar(i)}</strong></td>}
                <td style={{ whiteSpace: 'nowrap' }}>{fmtCuando(p.fecha_inicio)}</td>
                <td><TipoBadge nombre={p.tipo_nombre} /></td>
                <td>{p.enunciado_pregunta}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{analizada ? `${fmtNum(p.palabras_por_min, 0)} PPM` : '—'}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{analizada ? `${fmtNum(p.muletillas_por_min)}/min` : '—'}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {analizada ? <strong style={{ color: colorPuntaje(p.puntaje_general) }}>{p.puntaje_general}/100</strong> : <Estado estado={p.estado} />}
                </td>
                <td><Link to={`/practicas/${p.id_practica}`} className="btn btn-outline btn-sm">{analizada ? 'Ver reporte' : 'Ver estado'}</Link></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
