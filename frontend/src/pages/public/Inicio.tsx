import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { rutaInicio, useAuth } from '../../auth/AuthContext'
import { Marca } from '../../components/Shell'
import '../../styles/inicio.css'

/** Respuesta de ejemplo: las muletillas (true) se marcan con resaltador al cargar la página. */
const RESPUESTA: [string, boolean][] = [
  ['Eh,', true], [' una base relacional guarda los datos en tablas con un esquema fijo y, ', false], ['o sea,', true],
  [' garantiza transacciones. Una NoSQL, ', false], ['este,', true],
  [' guarda documentos sin un esquema rígido y escala mejor en varios servidores. ', false], ['Eh,', true],
  [' elegiría una u otra según cómo cambian los datos.', false],
]

const PASOS = [
  { titulo: 'Elige el tipo de entrevista', texto: 'Técnica, conductual o situacional. Recibes una pregunta al azar del banco oficial.' },
  { titulo: 'Responde en voz alta', texto: 'Graba desde el navegador entre 10 segundos y 3 minutos, como en una entrevista real.' },
  { titulo: 'Revisa tu evaluación', texto: 'Ves tu transcripción con las muletillas marcadas, tu ritmo y qué conceptos te faltaron.' },
]

/** Pesos reales de la rúbrica del servicio de análisis. */
const PESOS = [
  { nombre: 'Contenido', peso: 30, texto: 'Si mencionas los conceptos clave que espera la pregunta.', color: 'var(--petroleo)' },
  { nombre: 'Fluidez', peso: 30, texto: 'Cuántas muletillas dices por minuto.', color: 'var(--resaltador)' },
  { nombre: 'Ritmo', peso: 25, texto: 'Tus palabras por minuto; lo ideal está entre 120 y 160.', color: '#5f8fb4' },
  { nombre: 'Duración', peso: 15, texto: 'Si tu respuesta cabe en el tiempo recomendado.', color: '#b9c3d0' },
]


export default function Inicio() {
  const { usuario } = useAuth()
  let marca = 0

  return (
    <div className="ini">
      <header className="ini-barra">
        <Link to="/"><Marca /></Link>
        <nav className="ini-barra-acciones" aria-label="Cuenta">
          {usuario ? (
            <Link to={rutaInicio(usuario)} className="btn btn-primary btn-sm">Ir a mi panel</Link>
          ) : (<>
            <Link to="/login" className="ini-enlace">Iniciar sesión</Link>
            <Link to="/registro" className="btn btn-primary btn-sm">Crear cuenta</Link>
          </>)}
        </nav>
      </header>

      <main>
        <section className="ini-hero">
          <div className="ini-hero-texto">
            <h1>Ensaya la respuesta antes de que te hagan la pregunta.</h1>
            <p>InterviewAI te da una pregunta de entrevista, escucha tu respuesta y te muestra lo que un reclutador notaría: cuántas veces titubeas, a qué ritmo hablas y qué te faltó decir.</p>
            <div className="ini-hero-acciones">
              <Link to={usuario ? rutaInicio(usuario) : '/registro'} className="btn btn-primary">{usuario ? 'Ir a mi panel' : 'Crear mi cuenta gratis'}</Link>
              {!usuario && <Link to="/login" className="btn ini-btn-claro">Ya tengo cuenta</Link>}
            </div>
          </div>

          <figure className="ini-hoja" aria-label="Ejemplo de evaluación de una respuesta">
            <div className="ini-hoja-pregunta">
              <span className="badge badge-blue">Técnica</span>
              <p>¿Qué diferencia hay entre una base de datos relacional y una NoSQL?</p>
            </div>
            <blockquote className="ini-hoja-transcripcion">
              {RESPUESTA.map(([t, m], i) => m
                ? <mark key={i} className="ini-marca" style={{ animationDelay: `${0.5 + marca++ * 0.35}s` }}>{t}</mark>
                : <Fragment key={i}>{t}</Fragment>)}
            </blockquote>
            <figcaption className="ini-hoja-datos">
              <div><span>Puntaje</span><strong>78<small>/100</small></strong></div>
              <div><span>Ritmo</span><strong>132<small> ppm</small></strong></div>
              <div><span>Muletillas</span><strong className="ini-dato-marca">4</strong></div>
            </figcaption>
          </figure>
        </section>

        <section className="ini-seccion" aria-labelledby="como">
          <h2 id="como">Cómo funciona una práctica</h2>
          <ol className="ini-pasos">
            {PASOS.map((p, i) => (
              <li key={p.titulo}>
                <span className="ini-paso-num" aria-hidden>{i + 1}</span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ini-seccion ini-seccion-blanca" aria-labelledby="puntaje">
          <div className="ini-angosto">
            <h2 id="puntaje">Cómo se calcula tu puntaje</h2>
            <p className="ini-lead">Cuatro criterios medibles, siempre con los mismos pesos. Así sabes exactamente qué mejorar en la siguiente práctica.</p>
            <div className="ini-barra-pesos" role="img" aria-label={PESOS.map((p) => `${p.nombre} ${p.peso}%`).join(', ')}>
              {PESOS.map((p) => <span key={p.nombre} style={{ flexGrow: p.peso, background: p.color }} />)}
            </div>
            <dl className="ini-pesos">
              {PESOS.map((p) => (
                <div key={p.nombre}>
                  <dt><span className="ini-punto" style={{ background: p.color }} aria-hidden />{p.nombre} <strong>{p.peso}%</strong></dt>
                  <dd>{p.texto}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="ini-pie">
        <Marca />
        <span>Construcción y Evolución del Software, Grupo 5, ESPE</span>
      </footer>
    </div>
  )
}
