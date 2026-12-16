import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Cargando, Encabezado, TipoBadge, useApi } from '../../components/ui'
import type { Tipo } from '../../types'

/** Ayuda para el reclutador: cómo funcionan las propuestas, según las reglas reales de ms-banco. */

const PASOS = [
  { titulo: 'Propones la pregunta', texto: 'Llenas el formulario con el enunciado, la categoría, el nivel, los conceptos clave y por qué es importante evaluarla.' },
  { titulo: 'Queda "En revisión"', texto: 'Un administrador la revisa. Mientras tanto puedes editarla desde "Mis Propuestas" con el botón Editar.' },
  { titulo: 'El administrador decide', texto: 'Si la aprueba, entra al banco oficial y los postulantes ya pueden practicarla. Si la rechaza, te deja una nota explicando qué cambiar.' },
]

const NIVELES = [
  { nombre: 'Básico (Junior)', para: 'Estudiantes de primeros semestres o su primer empleo.', ejemplo: '¿Qué es una API REST?' },
  { nombre: 'Intermedio (Mid)', para: 'Estudiantes avanzados o con prácticas profesionales; se espera que apliquen lo que saben a un caso.', ejemplo: 'Al hacer merge aparece un conflicto con el código de un compañero. ¿Cómo lo resuelves?' },
  { nombre: 'Avanzado (Senior)', para: 'Perfiles con experiencia; se espera criterio para decidir entre alternativas y justificarlas.', ejemplo: '¿Cómo manejas la escalabilidad en microservicios?' },
]

export default function AyudaReclutador() {
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <div className="ayuda">
      <Encabezado
        titulo="Ayuda: cómo proponer preguntas"
        descripcion="Qué pasa con tus propuestas, qué tipos y niveles existen y cómo escribir una pregunta que se apruebe."
        acciones={<Link to="/reclutador/proponer" className="btn btn-primary">+ Proponer pregunta</Link>}
      />

      <nav className="ayuda-indice" aria-label="En esta página">
        <a href="#proceso">Qué pasa con tu propuesta</a>
        <a href="#tipos">Tipos de pregunta</a>
        <a href="#niveles">Niveles</a>
        <a href="#conceptos">Conceptos clave</a>
        <a href="#consejos">Cómo lograr que se apruebe</a>
      </nav>

      <section id="proceso" className="card ayuda-seccion">
        <h2>Qué pasa con tu propuesta</h2>
        <ol className="ayuda-pasos">
          {PASOS.map((p, i) => (
            <li key={p.titulo}><span className="ayuda-paso-num" aria-hidden>{i + 1}</span><div><strong>{p.titulo}</strong><p>{p.texto}</p></div></li>
          ))}
        </ol>
        <h3>Los estados que verás en "Mis Propuestas"</h3>
        <dl className="ayuda-lista">
          <div><dt><span className="badge badge-amber">En revisión</span></dt><dd>El administrador todavía no la revisa. Es el único momento en que puedes editarla.</dd></div>
          <div><dt><span className="badge badge-green">Aprobada</span></dt><dd>Ya está en el banco oficial. Los postulantes pueden recibirla al azar o encontrarla al buscar por tema.</dd></div>
          <div><dt><span className="badge badge-rose">Rechazada</span></dt><dd>Lee la observación del administrador. Una propuesta rechazada ya no se edita: envía una nueva con los cambios que te pidió.</dd></div>
        </dl>
      </section>

      <section id="tipos" className="card ayuda-seccion">
        <h2>Tipos de pregunta que puedes proponer</h2>
        <p>Cada propuesta pertenece a uno de estos tipos de entrevista. El postulante elige el tipo antes de practicar, así que la pregunta debe encajar claramente en uno.</p>
        {tipos.cargando ? <Cargando /> : (
          <div className="ayuda-tipos">
            {tipos.data?.map((t) => (
              <div key={t.id} className="ayuda-tipo">
                <TipoBadge nombre={t.nombre} />
                <p>{t.descripcion}</p>
                <p className="ayuda-nota">{EJEMPLO_TIPO[t.nombre] ?? ''}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section id="niveles" className="card ayuda-seccion">
        <h2>Niveles</h2>
        <p>El nivel indica para qué tipo de candidato está pensada la pregunta. Elige el que corresponda a lo que esperarías de alguien en ese puesto.</p>
        <table className="clean-table ayuda-ejemplo">
          <thead><tr><th>Nivel</th><th>Pensado para</th><th>Ejemplo</th></tr></thead>
          <tbody>{NIVELES.map((n) => <tr key={n.nombre}><td><strong>{n.nombre}</strong></td><td>{n.para}</td><td>"{n.ejemplo}"</td></tr>)}</tbody>
        </table>
      </section>

      <section id="conceptos" className="card ayuda-seccion">
        <h2>Conceptos clave</h2>
        <p>Son las ideas que una buena respuesta debería mencionar. El sistema revisa la transcripción del postulante y cuenta cuántas aparecen: eso es el <strong>30 % de su puntaje</strong> (la parte de "Contenido").</p>
        <ul className="ayuda-reglas">
          <li><strong>Escribe al menos 3</strong>, separados por comas. Ejemplo: <code>rama, merge, conflicto, commit, pull request</code>.</li>
          <li><strong>Usa palabras cortas</strong> que una persona diría hablando. El sistema busca esas palabras en lo que dijo el postulante: "conflicto" funciona mejor que "resolución adecuada de conflictos en el repositorio".</li>
          <li><strong>No importan tildes, mayúsculas ni plurales:</strong> "Commit" también encuentra "commits", y "validación" encuentra "validacion".</li>
          <li><strong>El postulante no los ve</strong> antes de responder; solo después, en su reporte, como conceptos mencionados o faltantes.</li>
        </ul>
      </section>

      <section id="consejos" className="card ayuda-seccion">
        <h2>Cómo lograr que se apruebe</h2>
        <ul className="ayuda-reglas">
          <li><strong>Que se responda hablando entre 1 y 2 minutos.</strong> Las preguntas aprobadas tienen un tiempo recomendado de 60 a 120 segundos, que el administrador puede ajustar.</li>
          <li><strong>Pide un caso o una explicación, no un dato.</strong> Si se responde con una sola frase, el postulante no puede practicar su comunicación.</li>
          <li><strong>Una sola pregunta por propuesta</strong>, escrita como la harías en una entrevista real.</li>
          <li><strong>Justifica con tu experiencia:</strong> cuenta por qué se pregunta en tus procesos de selección. Es lo que el administrador lee para decidir.</li>
          <li><strong>Revisa que no exista ya:</strong> las preguntas repetidas se suelen rechazar.</li>
        </ul>
        <h3>Ejemplo</h3>
        <div className="ayuda-comparacion">
          <div className="ayuda-mal"><span className="badge badge-rose">Se rechazaría</span><p>"¿Para qué sirve Git?"</p><p className="ayuda-nota">Se responde en una frase y no muestra cómo trabaja el candidato.</p></div>
          <div className="ayuda-bien"><span className="badge badge-green">Bien planteada</span><p>"Al hacer merge de tu rama, Git muestra un conflicto con los cambios de un compañero. ¿Cómo lo resuelves y qué haces para evitar que vuelva a pasar?"</p><p className="ayuda-nota">Pide un caso concreto y deja ver criterio y buenas prácticas.</p></div>
        </div>
        <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/reclutador/proponer" className="btn btn-primary">Proponer una pregunta</Link>
          <Link to="/reclutador/propuestas" className="btn btn-outline">Ver mis propuestas</Link>
        </div>
      </section>
    </div>
  )
}

const EJEMPLO_TIPO: Record<string, string> = {
  Conductual: 'Ejemplo: "Cuéntame de un proyecto en el que trabajaste en equipo y cuál fue tu aporte."',
  Situacional: 'Ejemplo: "Un cliente pide un cambio grande a mitad del sprint. ¿Qué haces?"',
  Técnica: 'Ejemplo: "¿Qué diferencia hay entre una base de datos relacional y una NoSQL?"',
}
