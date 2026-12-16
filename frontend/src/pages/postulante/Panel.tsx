import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { fmtNum } from '../../lib/format'
import { TablaPracticas } from '../../components/TablaPracticas'
import { Aviso, Cargando, Encabezado, Metrica, TipoBadge, Vacio, useApi } from '../../components/ui'
import type { Page, Practica, Progreso, Tipo } from '../../types'

const promedio = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

function nivel(p: number | null) {
  if (p == null) return 'Aún sin evaluaciones'
  return p >= 90 ? 'Nivel: Excelente' : p >= 80 ? 'Nivel: Muy bueno' : p >= 70 ? 'Nivel: Bueno' : p >= 60 ? 'Nivel: Regular' : 'Nivel: Por mejorar'
}

export default function PanelPostulante() {
  const { usuario } = useAuth()
  const prog = useApi<Progreso>('/api/practicas/progreso')
  const recientes = useApi<Page<Practica>>('/api/practicas', { query: { page: 0 } })
  const tipos = useApi<Tipo[]>('/api/banco/tipos')

  const serie = prog.data?.serie ?? []
  const semana = serie.filter((s) => Date.now() - new Date(s.fecha).getTime() < 7 * 86_400_000).length
  const ppm = promedio(serie.map((s) => s.palabras_por_min))
  const mpm = promedio(serie.map((s) => s.muletillas_por_min))
  const puntaje = promedio(serie.map((s) => s.puntaje_general))
  const ult3 = serie.slice(-3), prev3 = serie.slice(-6, -3)
  const mpmUlt = promedio(ult3.map((s) => s.muletillas_por_min)), mpmPrev = promedio(prev3.map((s) => s.muletillas_por_min))

  return (
    <>
      <Encabezado
        titulo={`Bienvenido, ${usuario?.nombres ?? ''}`}
        descripcion="Revisa tu resumen de prácticas y comienza una nueva simulación de entrevista."
        acciones={<Link to="/simulador" className="btn btn-primary">+ Iniciar práctica</Link>}
      />

      {prog.error ? <Aviso>{prog.error}</Aviso> : prog.cargando ? <Cargando /> : (
        <div className="metrics-row">
          <Metrica titulo="Prácticas realizadas" valor={serie.length} pista={`${semana} completadas esta semana`} />
          <Metrica titulo="Velocidad promedio" valor={ppm == null ? '—' : fmtNum(ppm, 0)} unidad="PPM"
            pista={ppm == null ? 'Sin datos aún' : ppm >= 120 && ppm <= 160 ? 'Ritmo adecuado (120 - 160)' : ppm < 120 ? 'Por debajo del rango (120 - 160)' : 'Por encima del rango (120 - 160)'}
            colorPista={ppm != null && ppm >= 120 && ppm <= 160 ? 'var(--success)' : undefined} />
          <Metrica titulo="Muletillas por minuto" valor={mpm == null ? '—' : fmtNum(mpm)}
            pista={mpmUlt != null && mpmPrev != null ? (mpmUlt < mpmPrev ? 'Reduciéndose en tus últimas prácticas' : 'Sin reducción en tus últimas prácticas') : 'Promedio de tus prácticas'} />
          <Metrica titulo="Calificación promedio" valor={puntaje == null ? '—' : fmtNum(puntaje, 0)} unidad={puntaje == null ? undefined : '/100'} pista={nivel(puntaje)} />
        </div>
      )}

      <div style={{ marginBottom: '2rem' }}>
        <h2 className="section-title">Tipos de entrevista disponibles</h2>
        {tipos.error ? <Aviso>{tipos.error}</Aviso> : !tipos.data ? <Cargando /> : (
          <div className="cards-grid" style={{ marginBottom: 0 }}>
            {tipos.data.map((t) => {
              const hechas = serie.filter((s) => s.tipo_nombre === t.nombre).length
              return (
                <div key={t.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem' }}>
                      <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Entrevista {t.nombre}</h3>
                      <TipoBadge nombre={`${hechas} ${hechas === 1 ? 'práctica' : 'prácticas'}`} />
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>{t.descripcion}</p>
                  </div>
                  <Link to={`/simulador?tipo=${t.id}`} className="btn btn-outline btn-sm" style={{ alignSelf: 'flex-start' }}>Practicar {t.nombre.toLowerCase()} →</Link>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="card card-flush">
        <div className="card-flush-head">
          <h2>Prácticas recientes</h2>
          <Link to="/historial" className="link" style={{ fontSize: '0.825rem', fontWeight: 500 }}>Ver historial completo →</Link>
        </div>
        {recientes.error ? <div style={{ padding: '1rem' }}><Aviso>{recientes.error}</Aviso></div>
          : !recientes.data ? <div style={{ padding: '0 1.5rem' }}><Cargando /></div>
          : recientes.data.content.length === 0
            ? <Vacio titulo="Todavía no tienes prácticas" accion={<Link to="/simulador" className="btn btn-primary btn-sm">Hacer mi primera práctica</Link>}>Tus prácticas aparecerán aquí.</Vacio>
            : <TablaPracticas practicas={recientes.data.content.slice(0, 5)} />}
      </div>
    </>
  )
}
