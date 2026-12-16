import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { AreaTexto, Aviso, Boton, Campo, Selector, mensajeDe } from './ui'
import type { Nivel, Tipo } from '../types'

export interface DatosPregunta {
  idTipo: string
  enunciado: string
  nivel: Nivel | ''
  conceptos: string[]
  tiempoMinSeg?: number
  tiempoMaxSeg?: number
  justificacion?: string
}

/** Formulario de pregunta (admin) o de propuesta (reclutador). RN-07: enunciado, tipo, nivel y 3+ conceptos. */
export function PreguntaForm({ tipos, inicial, modo, textoEnviar, onEnviar, onCancelar }: {
  tipos: Tipo[]
  inicial?: Partial<DatosPregunta>
  modo: 'pregunta' | 'propuesta'
  textoEnviar: string
  onEnviar: (d: DatosPregunta) => Promise<void>
  onCancelar: () => void
}) {
  const [d, setD] = useState<DatosPregunta>({
    idTipo: '', enunciado: '', nivel: '', conceptos: [], tiempoMinSeg: 60, tiempoMaxSeg: 120, justificacion: '',
    ...inicial,
  })
  const [concepto, setConcepto] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  function agregar() {
    const c = concepto.trim().toLowerCase()
    if (c && !d.conceptos.includes(c)) setD({ ...d, conceptos: [...d.conceptos, c] })
    setConcepto('')
  }
  function onTecla(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); agregar() }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const err: Record<string, string> = {}
    if (!d.idTipo) err.idTipo = 'Elige el tipo de entrevista.'
    if (!d.nivel) err.nivel = 'Elige el nivel.'
    if (d.enunciado.trim().length < 10) err.enunciado = 'Escribe la pregunta completa.'
    if (d.conceptos.length < 3) err.conceptos = `Agrega al menos 3 conceptos clave (llevas ${d.conceptos.length}).`
    if (modo === 'propuesta' && !d.justificacion?.trim()) err.justificacion = 'Explica por qué esta pregunta aporta al banco.'
    if (modo === 'pregunta' && (d.tiempoMinSeg ?? 0) > (d.tiempoMaxSeg ?? 0)) err.tiempo = 'El tiempo mínimo no puede ser mayor que el máximo.'
    setErrores(err)
    if (Object.keys(err).length) return
    setCargando(true); setError(null)
    try { await onEnviar({ ...d, enunciado: d.enunciado.trim(), justificacion: d.justificacion?.trim() }) }
    catch (ex) { setError(mensajeDe(ex)) }
    finally { setCargando(false) }
  }

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      {error && <Aviso>{error}</Aviso>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Selector etiqueta="Tipo de entrevista" value={d.idTipo} onChange={(e) => setD({ ...d, idTipo: e.target.value })} error={errores.idTipo}>
          <option value="">Elige uno</option>
          {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </Selector>
        <Selector etiqueta="Nivel" value={d.nivel} onChange={(e) => setD({ ...d, nivel: e.target.value as Nivel })} error={errores.nivel}>
          <option value="">Elige uno</option>
          <option value="basico">Básico</option>
          <option value="intermedio">Intermedio</option>
          <option value="avanzado">Avanzado</option>
        </Selector>
      </div>
      <AreaTexto etiqueta="Pregunta" value={d.enunciado} onChange={(e) => setD({ ...d, enunciado: e.target.value })} error={errores.enunciado} />

      <div>
        <label htmlFor="concepto" className="mb-1.5 block text-sm font-semibold">Conceptos clave</label>
        <div className="flex gap-2">
          <input
            id="concepto"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            onKeyDown={onTecla}
            placeholder="Escribe un concepto y pulsa Enter"
            aria-describedby="concepto-ayuda"
            className="min-h-11 flex-1 rounded-lg border border-linea bg-superficie px-3 text-[15px] focus:border-petroleo"
          />
          <Boton type="button" variante="secundario" onClick={agregar}>Agregar</Boton>
        </div>
        <p id="concepto-ayuda" className={errores.conceptos ? 'mt-1 text-sm text-peligro' : 'mt-1 text-sm text-suave'}>
          {errores.conceptos ?? 'El análisis revisa si el postulante los menciona. Mínimo 3.'}
        </p>
        {d.conceptos.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {d.conceptos.map((c) => (
              <li key={c} className="inline-flex items-center gap-1 rounded-full bg-petroleo-claro py-1 pl-3 pr-1 text-sm font-medium text-petroleo-oscuro">
                {c}
                <button type="button" onClick={() => setD({ ...d, conceptos: d.conceptos.filter((x) => x !== c) })} aria-label={`Quitar ${c}`} className="rounded-full p-1 hover:bg-petroleo/15">
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {modo === 'pregunta' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Tiempo mínimo recomendado (s)" type="number" min={10} max={180} value={d.tiempoMinSeg} onChange={(e) => setD({ ...d, tiempoMinSeg: Number(e.target.value) })} error={errores.tiempo} />
          <Campo etiqueta="Tiempo máximo recomendado (s)" type="number" min={10} max={180} value={d.tiempoMaxSeg} onChange={(e) => setD({ ...d, tiempoMaxSeg: Number(e.target.value) })} />
        </div>
      ) : (
        <AreaTexto etiqueta="Justificación" value={d.justificacion} onChange={(e) => setD({ ...d, justificacion: e.target.value })} error={errores.justificacion} ayuda="Por qué esta pregunta es útil para los postulantes." />
      )}

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Boton type="button" variante="fantasma" onClick={onCancelar}>Cancelar</Boton>
        <Boton type="submit" cargando={cargando}>{textoEnviar}</Boton>
      </div>
    </form>
  )
}
