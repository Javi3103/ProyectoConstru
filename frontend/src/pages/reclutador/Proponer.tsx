import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { CamposPregunta, validarPregunta, type DatosPregunta } from '../../components/CamposPregunta'
import { AreaTexto, Aviso, Boton, Cargando, Encabezado, mensajeDe, parsearConceptos, useApi } from '../../components/ui'
import type { Page, Propuesta, Tipo } from '../../types'

/** Proponer pregunta (y editar una propia mientras sigue en revisión). */
export default function Proponer() {
  const { id } = useParams()
  const nav = useNavigate()
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const mias = useApi<Page<Propuesta>>(id ? '/api/banco/propuestas/mias' : null, { query: { size: 100 } })
  const [d, setD] = useState<DatosPregunta>({ idTipo: '', enunciado: '', nivel: '', conceptos: '' })
  const [justificacion, setJustificacion] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const original = id ? mias.data?.content.find((p) => p.id === id) : undefined
  useEffect(() => {
    if (!original) return
    setD({ idTipo: original.tipo.id, enunciado: original.enunciado, nivel: original.nivel, conceptos: original.conceptos.join(', ') })
    setJustificacion(original.justificacion)
  }, [original])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const err = validarPregunta(d)
    if (!justificacion.trim()) err.justificacion = 'Explica por qué es importante evaluar este tema.'
    setErrores(err)
    if (Object.keys(err).length) return
    setCargando(true); setError(null)
    const body = { idTipo: d.idTipo, enunciado: d.enunciado.trim(), nivel: d.nivel, conceptos: parsearConceptos(d.conceptos), justificacion: justificacion.trim() }
    try {
      if (id) await api(`/api/banco/propuestas/${id}`, { method: 'PUT', body })
      else await api('/api/banco/propuestas', { body })
      nav('/reclutador/propuestas', { state: { aviso: id ? 'Propuesta actualizada.' : 'Propuesta enviada con éxito. Ya aparece en tu listado en estado "En revisión".' } })
    } catch (err2) {
      setError(mensajeDe(err2))
    } finally {
      setCargando(false)
    }
  }

  if (id && mias.cargando) return <Cargando />
  if (id && !mias.cargando && !original) return <Aviso>No se encontró la propuesta o ya no puedes editarla.</Aviso>
  if (original && original.estado !== 'en_revision') return <Aviso>Solo se pueden editar las propuestas que siguen en revisión.</Aviso>

  return (
    <div style={{ maxWidth: 800 }}>
      <Encabezado
        titulo={id ? 'Editar Propuesta' : 'Proponer Pregunta de Entrevista'}
        descripcion={<>Envía preguntas representativas de procesos de selección para revisión del administrador. <Link to="/reclutador/ayuda" className="link">¿Cómo escribir una buena propuesta?</Link></>}
        acciones={<Link to="/reclutador/propuestas" className="btn btn-outline btn-sm">Ver mis propuestas →</Link>}
      />
      <div className="card">
        {error && <Aviso>{error}</Aviso>}
        {!tipos.data ? <Cargando /> : (
          <form onSubmit={enviar} noValidate>
            <CamposPregunta d={d} set={setD} tipos={tipos.data} errores={errores} />
            <AreaTexto etiqueta="Justificación o relevancia" placeholder="¿Por qué es importante evaluar este tema en candidatos?"
              value={justificacion} onChange={(e) => setJustificacion(e.target.value)} error={errores.justificacion} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <Link to={id ? '/reclutador/propuestas' : '/reclutador'} className="btn btn-outline">Cancelar</Link>
              <Boton type="submit" cargando={cargando}>{id ? 'Guardar cambios' : 'Enviar propuesta'}</Boton>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
