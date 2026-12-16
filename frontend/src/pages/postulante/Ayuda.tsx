import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Encabezado } from '../../components/ui'

/** Reglas reales del servicio de análisis, explicadas para el postulante. */
const CRITERIOS = [
  {
    id: 'contenido', nombre: 'Contenido', peso: 30,
    mide: 'Si en tu respuesta mencionas las ideas que un reclutador espera escuchar para esa pregunta. Cada pregunta tiene una lista de conceptos clave (por ejemplo, para "¿Qué es una API REST?": HTTP, recursos, verbos).',
    tabla: [['Mencionas todos los conceptos', '100'], ['Mencionas 3 de 4', '75'], ['Mencionas 1 de 4', '25']],
    nota: 'La nota es el porcentaje de conceptos que mencionaste. No importa el orden ni que uses plural o singular.',
  },
  {
    id: 'fluidez', nombre: 'Fluidez', peso: 30,
    mide: 'Cuántas muletillas dices por cada minuto que hablas. Muletillas son palabras de relleno como "eh", "este", "o sea", "bueno", "tipo" o "pues".',
    tabla: [['2 o menos por minuto', '100'], ['Entre 2 y 4 por minuto', '75'], ['Entre 4 y 6 por minuto', '50'], ['Más de 6 por minuto', '25']],
    nota: 'Se cuenta por minuto para que sea justo: decir 3 muletillas en 2 minutos no es lo mismo que en 30 segundos.',
  },
  {
    id: 'ritmo', nombre: 'Ritmo', peso: 25,
    mide: 'Qué tan rápido hablas, en palabras por minuto (PPM). Muy lento suena inseguro; muy rápido cuesta seguirte.',
    tabla: [['Entre 120 y 160 PPM (ideal)', '100'], ['Entre 100 y 119, o entre 161 y 180', '70'], ['Menos de 100 o más de 180', '40']],
    nota: 'Una conversación tranquila suele estar entre 120 y 160 palabras por minuto.',
  },
  {
    id: 'duracion', nombre: 'Duración', peso: 15,
    mide: 'Si tu respuesta dura lo que se recomienda para esa pregunta. El tiempo recomendado aparece junto a la pregunta (por ejemplo, de 60 a 120 segundos).',
    tabla: [['Dentro del tiempo recomendado', '100'], ['Más corta o más larga', '60']],
    nota: 'Responder demasiado corto suele dejar ideas fuera; demasiado largo, perder la atención de quien escucha.',
  },
]

const EJEMPLO = [
  { nombre: 'Contenido', nota: 100, peso: 30 },
  { nombre: 'Fluidez', nota: 75, peso: 30 },
  { nombre: 'Ritmo', nota: 40, peso: 25 },
  { nombre: 'Duración', nota: 100, peso: 15 },
]

export default function Ayuda() {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])
  const total = EJEMPLO.reduce((a, c) => a + (c.nota * c.peso) / 100, 0)

  return (
    <div className="ayuda">
      <Encabezado titulo="Ayuda: cómo se evalúa tu práctica" descripcion="Qué significa cada número que ves en tus reportes, tu historial y la gráfica de evolución." />

      <nav className="ayuda-indice" aria-label="En esta página">
        <a href="#puntaje">Cómo se calcula el puntaje</a>
        <a href="#criterios">Las 4 partes del puntaje</a>
        <a href="#historial">Cómo leer tu historial y la gráfica</a>
        <a href="#reglas">Reglas de las prácticas</a>
      </nav>

      <section id="puntaje" className="card ayuda-seccion">
        <h2>Cómo se calcula el puntaje</h2>
        <p>Tu puntaje va de 0 a 100. Se arma con <strong>4 partes</strong>: qué dices (contenido), cómo lo dices (fluidez y ritmo) y cuánto tardas (duración). Cada parte recibe su propia nota de 0 a 100, pero no todas pesan igual en el resultado final.</p>
        <div className="ayuda-pesos" role="img" aria-label="Contenido 30%, Fluidez 30%, Ritmo 25%, Duración 15%">
          {CRITERIOS.map((c) => (
            <div key={c.id} style={{ flexGrow: c.peso }} className={`ayuda-peso ayuda-peso-${c.id}`}>
              <strong>{c.peso}%</strong><span>{c.nombre}</span>
            </div>
          ))}
        </div>
        <h3>Un ejemplo</h3>
        <p>Imagina que mencionaste todos los conceptos, dijiste algunas muletillas, hablaste algo lento y respetaste el tiempo. Cada nota aporta una parte de su valor según su peso:</p>
        <table className="clean-table ayuda-ejemplo">
          <thead><tr><th>Parte</th><th>Tu nota</th><th>Cuenta el</th><th>Te aporta</th></tr></thead>
          <tbody>
            {EJEMPLO.map((c) => (
              <tr key={c.nombre}><td>{c.nombre}</td><td>{c.nota}</td><td>{c.peso}%</td><td><strong>{((c.nota * c.peso) / 100).toLocaleString('es-EC')} puntos</strong></td></tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={3}>Puntaje final</td><td><strong>{Math.round(total)} de 100</strong></td></tr></tfoot>
        </table>
        <p className="ayuda-nota">En este ejemplo, lo que más bajó el puntaje fue el ritmo: hablar entre 120 y 160 palabras por minuto lo habría subido a 93.</p>
      </section>

      <section id="criterios" className="ayuda-seccion">
        <h2>Las 4 partes del puntaje</h2>
        <div className="ayuda-criterios">
          {CRITERIOS.map((c) => (
            <article key={c.id} className="card">
              <div className="ayuda-criterio-cab"><h3>{c.nombre}</h3><span className="badge badge-blue">Cuenta el {c.peso}%</span></div>
              <p>{c.mide}</p>
              <table className="ayuda-tabla">
                <thead><tr><th>Si…</th><th>Tu nota</th></tr></thead>
                <tbody>{c.tabla.map(([si, n]) => <tr key={si}><td>{si}</td><td><strong>{n}</strong></td></tr>)}</tbody>
              </table>
              <p className="ayuda-nota">{c.nota}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="historial" className="card ayuda-seccion">
        <h2>Cómo leer tu historial y la gráfica</h2>
        <h3>Las columnas de la tabla</h3>
        <dl className="ayuda-lista">
          <div><dt>Velocidad (PPM)</dt><dd>Palabras por minuto con las que respondiste. Lo ideal es entre 120 y 160.</dd></div>
          <div><dt>Muletillas (/min)</dt><dd>Muletillas que dijiste por cada minuto. Mientras más bajo, mejor; 2 o menos es excelente.</dd></div>
          <div><dt>Puntaje</dt><dd>Tu nota final de 0 a 100. Si la práctica no se pudo evaluar, verás su estado (por ejemplo, "Pendiente de análisis").</dd></div>
          <div><dt>Detalle</dt><dd>Abre el reporte completo: tu transcripción con las muletillas marcadas, los conceptos que te faltaron y recomendaciones.</dd></div>
        </dl>
        <h3>La gráfica de evolución</h3>
        <dl className="ayuda-lista">
          <div><dt>Cada punto</dt><dd>Es una práctica evaluada, de la más antigua (izquierda) a la más reciente (derecha). Pasa el mouse sobre un punto para ver sus datos y haz clic para abrir su reporte.</dd></div>
          <div><dt>Línea verde</dt><dd>Tu puntaje en cada práctica. Se lee con los números de la izquierda (0 a 100). Si sube, vas mejorando.</dd></div>
          <div><dt>Línea roja punteada</dt><dd>Tus muletillas por minuto. Se lee con los números rojos de la derecha. Si baja, vas mejorando.</dd></div>
        </dl>
        <h3>Los datos debajo de la gráfica</h3>
        <dl className="ayuda-lista">
          <div><dt>Reducción de muletillas</dt><dd>Cuánto bajaron tus muletillas por minuto entre tu primera y tu última práctica, en porcentaje.</dd></div>
          <div><dt>Ritmo promedio</dt><dd>El promedio de tu velocidad en todas las prácticas que muestra la gráfica.</dd></div>
          <div><dt>Mejora de puntaje</dt><dd>Cuántos puntos ganaste (o perdiste) entre tu primera y tu última práctica.</dd></div>
          <div><dt>Porcentaje de mejora</dt><dd>Si filtras por un tipo de entrevista y tienes al menos 6 prácticas de ese tipo, se compara el promedio de tus 3 primeras con el de tus 3 últimas. Es más justo porque una sola sesión buena o mala no lo cambia todo, y porque compara preguntas del mismo tipo.</dd></div>
        </dl>
      </section>

      <section id="reglas" className="card ayuda-seccion">
        <h2>Reglas de las prácticas</h2>
        <ul className="ayuda-reglas">
          <li><strong>Duración de la grabación:</strong> entre 10 segundos y 3 minutos. Si dura menos de 10 segundos no se evalúa.</li>
          <li><strong>Límite diario:</strong> puedes enviar hasta 10 respuestas al día para evaluar. Pedir preguntas o cambiarlas no cuenta, solo enviar.</li>
          <li><strong>Si la evaluación falla:</strong> la práctica queda "Pendiente de análisis" y puedes reintentarla durante 24 horas desde su reporte.</li>
          <li><strong>Tu audio:</strong> se usa solo para obtener la transcripción y se borra en cuanto termina la evaluación.</li>
        </ul>
        <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/simulador" className="btn btn-primary">Ir al simulador</Link>
          <Link to="/historial" className="btn btn-outline">Ver mi historial</Link>
        </div>
      </section>
    </div>
  )
}
