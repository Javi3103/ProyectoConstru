import { AreaTexto, Campo, Selector, parsearConceptos } from './ui'
import type { Nivel, Tipo } from '../types'

export interface DatosPregunta { idTipo: string; enunciado: string; nivel: Nivel | ''; conceptos: string }

export const NIVELES: { valor: Nivel; texto: string }[] = [
  { valor: 'basico', texto: 'Básico (Junior)' },
  { valor: 'intermedio', texto: 'Intermedio (Mid)' },
  { valor: 'avanzado', texto: 'Avanzado (Senior)' },
]

/** RN-07: enunciado, tipo, nivel y al menos 3 conceptos clave. Devuelve los errores por campo. */
export function validarPregunta(d: DatosPregunta): Record<string, string> {
  const e: Record<string, string> = {}
  if (d.enunciado.trim().length < 10) e.enunciado = 'Escribe la pregunta completa.'
  if (!d.idTipo) e.idTipo = 'Elige la categoría.'
  if (!d.nivel) e.nivel = 'Elige el nivel.'
  const n = parsearConceptos(d.conceptos).length
  if (n < 3) e.conceptos = `Escribe al menos 3 conceptos clave separados por comas (llevas ${n}).`
  return e
}

export function CamposPregunta({ d, set, tipos, errores, etiquetaNivel = 'Nivel objetivo' }: {
  d: DatosPregunta; set: (d: DatosPregunta) => void; tipos: Tipo[]; errores: Record<string, string>; etiquetaNivel?: string
}) {
  return (
    <>
      <AreaTexto etiqueta="Enunciado de la pregunta" placeholder="Ej: ¿Cómo estructurarías las pruebas unitarias y de integración en un pipeline CI/CD?"
        value={d.enunciado} onChange={(e) => set({ ...d, enunciado: e.target.value })} error={errores.enunciado} />
      <div className="form-row">
        <Selector etiqueta="Categoría" value={d.idTipo} onChange={(e) => set({ ...d, idTipo: e.target.value })} error={errores.idTipo}>
          <option value="">Elige una</option>
          {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </Selector>
        <Selector etiqueta={etiquetaNivel} value={d.nivel} onChange={(e) => set({ ...d, nivel: e.target.value as Nivel })} error={errores.nivel}>
          <option value="">Elige uno</option>
          {NIVELES.map((n) => <option key={n.valor} value={n.valor}>{n.texto}</option>)}
        </Selector>
      </div>
      <Campo etiqueta="Conceptos clave esperados" placeholder="Separados por comas (ej. pirámide de testing, mocks, integración)"
        value={d.conceptos} onChange={(e) => set({ ...d, conceptos: e.target.value })} error={errores.conceptos}
        ayuda="El análisis revisa si el postulante menciona estos conceptos. Mínimo 3." />
    </>
  )
}
