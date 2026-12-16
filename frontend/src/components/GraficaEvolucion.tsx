import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fmtFecha, fmtFechaCorta, fmtNum } from '../lib/format'
import type { PuntoProgreso } from '../types'

/**
 * Gráfica de evolución: puntaje (eje izquierdo, 0-100) y muletillas por minuto (eje derecho, línea punteada).
 * Al pasar el mouse o el foco del teclado por una sesión se muestra su detalle; con clic o Enter se abre el reporte.
 */
export function GraficaEvolucion({ serie }: { serie: PuntoProgreso[] }) {
  const nav = useNavigate()
  const [activo, setActivo] = useState<number | null>(null)
  const W = 700, H = 180, X0 = 44, X1 = 656, Y0 = 20, Y1 = 160
  const maxM = Math.max(1, Math.ceil(Math.max(...serie.map((s) => s.muletillas_por_min))))
  const x = (i: number) => (serie.length === 1 ? (X0 + X1) / 2 : X0 + (i * (X1 - X0)) / (serie.length - 1))
  const yP = (v: number) => Y1 - (v / 100) * (Y1 - Y0)
  const yM = (v: number) => Y1 - (v / maxM) * (Y1 - Y0)
  const linea = (f: (s: PuntoProgreso) => number) => serie.map((s, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${f(s).toFixed(1)}`).join(' ')
  const cada = Math.ceil(serie.length / 7)
  const ancho = serie.length > 1 ? (X1 - X0) / (serie.length - 1) : X1 - X0
  const p = activo != null ? serie[activo] : null
  const previo = activo != null && activo > 0 ? serie[activo - 1] : null
  const abrir = (i: number) => nav(`/practicas/${serie[i].id_practica}`)

  return (
    <div className="grafica" onMouseLeave={() => setActivo(null)}>
      <svg viewBox={`0 0 ${W} ${H + 20}`} style={{ width: '100%', height: 200, overflow: 'visible' }} role="group"
        aria-label={`Evolución de ${serie.length} sesiones. Usa Tab para recorrer las sesiones y Enter para abrir su reporte.`}>
        {[100, 75, 50, 25].map((v) => (
          <g key={v} aria-hidden>
            <line x1={X0} y1={yP(v)} x2={X1} y2={yP(v)} stroke="#cbd5e1" strokeDasharray="3" />
            <text x={X0 - 8} y={yP(v) + 4} fill="#94a3b8" fontSize="11" textAnchor="end">{v}</text>
            <text x={X1 + 8} y={yP(v) + 4} fill="#f87171" fontSize="11">{fmtNum((v / 100) * maxM)}</text>
          </g>
        ))}
        <line x1={X0} y1={Y1} x2={X1} y2={Y1} stroke="#94a3b8" aria-hidden />
        {activo != null && <line x1={x(activo)} y1={Y0 - 8} x2={x(activo)} y2={Y1} stroke="var(--tinta)" strokeOpacity="0.25" strokeWidth="2" aria-hidden />}
        <path d={linea((s) => yP(s.puntaje_general))} fill="none" stroke="var(--primary)" strokeWidth="2.5" aria-hidden />
        <path d={linea((s) => yM(s.muletillas_por_min))} fill="none" stroke="var(--danger)" strokeWidth="2" strokeDasharray="4" aria-hidden />
        {serie.map((s, i) => {
          const sel = activo === i
          return (
            <g key={s.id_practica} className="grafica-sesion" tabIndex={0} role="button"
              aria-label={`Sesión ${i + 1}, ${fmtFecha(s.fecha)}, ${s.tipo_nombre}: puntaje ${s.puntaje_general} de 100, ${fmtNum(s.muletillas_por_min)} muletillas por minuto, ${fmtNum(s.palabras_por_min, 0)} palabras por minuto. Enter para ver el reporte.`}
              onMouseEnter={() => setActivo(i)} onFocus={() => setActivo(i)} onBlur={() => setActivo(null)}
              onClick={() => abrir(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(i) } }}>
              {/* zona amplia para que sea fácil apuntar a la sesión */}
              <rect x={x(i) - ancho / 2} y={Y0 - 10} width={ancho} height={Y1 - Y0 + 30} fill="transparent" />
              <circle cx={x(i)} cy={yP(s.puntaje_general)} r={sel ? 7 : i === serie.length - 1 ? 5 : 4} fill="var(--primary)" stroke="#fff" strokeWidth={sel ? 2 : 0} />
              <circle cx={x(i)} cy={yM(s.muletillas_por_min)} r={sel ? 5.5 : 3.5} fill="var(--danger)" stroke="#fff" strokeWidth={sel ? 2 : 0} />
              {(i % cada === 0 || i === serie.length - 1 || sel) && (
                <text x={x(i)} y={Y1 + 18} fill={sel || i === serie.length - 1 ? 'var(--primary)' : '#64748b'} fontWeight={sel || i === serie.length - 1 ? 600 : 400} fontSize="11" textAnchor="middle">
                  {i === serie.length - 1 ? `Última (${fmtFechaCorta(s.fecha)})` : `Sesión ${i + 1}`}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {/* El detalle va debajo de la gráfica, nunca encima de los puntos. Altura fija: la página no salta. */}
      <div className={`grafica-detalle ${p ? 'activo' : ''}`} aria-live="polite">
        {p && activo != null ? (<>
          <div className="gd-cab"><strong>Sesión {activo + 1}</strong><span>{fmtFecha(p.fecha)} · {p.tipo_nombre}</span><span className="gd-pie">Clic en el punto para ver el reporte</span></div>
          <div className="gd-dato"><span>Puntaje</span><b>{p.puntaje_general}<small>/100</small></b>{previo && <Cambio v={p.puntaje_general - previo.puntaje_general} mejorSiSube />}</div>
          <div className="gd-dato"><span>Muletillas por minuto</span><b>{fmtNum(p.muletillas_por_min)}</b>{previo && <Cambio v={p.muletillas_por_min - previo.muletillas_por_min} decimales />}</div>
          <div className="gd-dato"><span>Velocidad</span><b>{fmtNum(p.palabras_por_min, 0)}<small> PPM</small></b>
            <em className={p.palabras_por_min >= 120 && p.palabras_por_min <= 160 ? 'tip-ok' : 'tip-aviso'}>{p.palabras_por_min < 120 ? 'lento' : p.palabras_por_min > 160 ? 'rápido' : 'ideal'}</em></div>
        </>) : (
          <span className="gd-vacio">Pasa el mouse sobre un punto de la gráfica para ver el detalle de esa práctica aquí.</span>
        )}
      </div>
    </div>
  )
}

/** Diferencia con la sesión anterior, en verde si mejoró. Para muletillas, bajar es mejorar. */
function Cambio({ v, mejorSiSube = false, decimales = false }: { v: number; mejorSiSube?: boolean; decimales?: boolean }) {
  if (Math.abs(v) < (decimales ? 0.05 : 0.5)) return <em className="tip-igual">= que la anterior</em>
  const mejora = mejorSiSube ? v > 0 : v < 0
  return <em className={mejora ? 'tip-ok' : 'tip-mal'}>{v > 0 ? '▲' : '▼'} {decimales ? fmtNum(Math.abs(v)) : Math.abs(Math.round(v))} vs. anterior</em>
}
