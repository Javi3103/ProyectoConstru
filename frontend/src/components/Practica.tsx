import { cx } from './ui'
import { fmtDuracion } from '../lib/format'

/** Escala de nerviosismo de 1 a 5 como grupo de botones de radio. */
export function Escala({ etiqueta, valor, onCambio }: { etiqueta: string; valor: number | null; onCambio: (v: number) => void }) {
  const textos = ['Muy tranquilo', 'Tranquilo', 'Algo nervioso', 'Nervioso', 'Muy nervioso']
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{etiqueta}</legend>
      <div className="flex flex-wrap gap-2">
        {textos.map((t, i) => {
          const v = i + 1
          const activo = valor === v
          return (
            <label key={v} className={cx(
              'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors',
              activo ? 'border-petroleo bg-petroleo-claro text-petroleo-oscuro' : 'border-linea bg-superficie hover:border-tinta/40',
            )}>
              <input type="radio" name={etiqueta} value={v} checked={activo} onChange={() => onCambio(v)} className="sr-only" />
              <span className="num font-titulo font-bold">{v}</span> {t}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

const R = 104
const C = 2 * Math.PI * R

function arco(desde: number, hasta: number) {
  const a = Math.max(0, Math.min(1, desde))
  const b = Math.max(a, Math.min(1, hasta))
  return { strokeDasharray: `${(b - a) * C} ${C}`, strokeDashoffset: -a * C }
}

/**
 * Anillo de grabación: la vuelta completa es el tiempo máximo; la franja ámbar es el tiempo recomendado
 * para la pregunta y la marca indica el mínimo aceptado.
 */
export function AnilloGrabacion({ segundos, maxSeg, minSeg, recomendado, grabando, nivel }: {
  segundos: number; maxSeg: number; minSeg: number; recomendado: { min_seg: number; max_seg: number }; grabando: boolean; nivel: number
}) {
  const p = segundos / maxSeg
  const angMin = (minSeg / maxSeg) * 2 * Math.PI - Math.PI / 2
  const corto = segundos < minSeg
  return (
    <div className="relative mx-auto size-[248px]">
      <div
        aria-hidden
        className="absolute inset-[22px] rounded-full bg-petroleo/15 transition-transform duration-100"
        style={{ transform: `scale(${grabando ? 1 + nivel * 0.18 : 1})` }}
      />
      <svg viewBox="0 0 248 248" className="relative size-full" aria-hidden>
        <g transform="rotate(-90 124 124)">
          <circle cx="124" cy="124" r={R} fill="none" stroke="var(--color-linea)" strokeWidth="14" />
          <circle cx="124" cy="124" r={R} fill="none" stroke="var(--color-resaltador-claro)" strokeWidth="14"
            style={arco(recomendado.min_seg / maxSeg, recomendado.max_seg / maxSeg)} />
          {p > 0 && (
            <circle cx="124" cy="124" r={R} fill="none" stroke="var(--color-petroleo)" strokeWidth="14" strokeLinecap="round"
              style={{ ...arco(0, p), transition: 'stroke-dasharray 250ms linear' }} />
          )}
        </g>
        <line
          x1={124 + (R - 12) * Math.cos(angMin)} y1={124 + (R - 12) * Math.sin(angMin)}
          x2={124 + (R + 12) * Math.cos(angMin)} y2={124 + (R + 12) * Math.sin(angMin)}
          stroke="var(--color-tinta)" strokeWidth="3" strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num font-titulo text-[44px] font-bold leading-none" aria-live="off">{fmtDuracion(segundos)}</span>
        <span className="mt-2 flex items-center gap-1.5 text-sm text-suave">
          {grabando && <span className="pulso size-2.5 rounded-full bg-peligro" aria-hidden />}
          {grabando ? (corto ? `Mínimo ${minSeg} s` : 'Grabando') : `de ${fmtDuracion(maxSeg)}`}
        </span>
      </div>
    </div>
  )
}

/** Puntaje grande con barra de color según el rango. */
export function colorPuntaje(p: number | null | undefined) {
  if (p == null) return 'text-suave'
  return p >= 75 ? 'text-exito' : p >= 50 ? 'text-[#8a6410]' : 'text-peligro'
}
