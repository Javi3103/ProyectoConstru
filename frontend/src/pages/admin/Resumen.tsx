import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { etiquetaEstado, fmtNum } from '../../lib/format'
import { Aviso, Cargando, Encabezado, Metrica, Tarjeta, useApi } from '../../components/ui'
import type { EstadisticasBanco, EstadisticasPracticas, ResumenCuentas } from '../../types'

export default function Resumen() {
  const cuentas = useApi<ResumenCuentas>('/api/admin/resumen')
  const banco = useApi<EstadisticasBanco>('/api/banco/estadisticas')
  const practicas = useApi<EstadisticasPracticas>('/api/practicas/estadisticas')

  return (
    <>
      <Encabezado titulo="Resumen" descripcion="Datos agregados de la plataforma. No incluye reportes individuales ni audios." />
      <div className="space-y-6">
        <section aria-labelledby="h-cuentas">
          <h2 id="h-cuentas" className="mb-3 text-lg font-bold">Cuentas</h2>
          {cuentas.error ? <Aviso>{cuentas.error}</Aviso> : !cuentas.data ? <Cargando /> : (
            <div className="grid gap-3 sm:grid-cols-3">
              <Metrica etiqueta="Reclutadores activos" valor={cuentas.data.reclutadoresActivos} />
              <Metrica etiqueta="Invitaciones pendientes" valor={cuentas.data.invitacionesPendientes} />
              <Metrica etiqueta="Cuentas deshabilitadas" valor={cuentas.data.cuentasDeshabilitadas} />
            </div>
          )}
        </section>

        <section aria-labelledby="h-practicas">
          <h2 id="h-practicas" className="mb-3 text-lg font-bold">Prácticas</h2>
          {practicas.error ? <Aviso>{practicas.error}</Aviso> : !practicas.data ? <Cargando /> : (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="grid content-start gap-3 sm:grid-cols-2">
                <Metrica etiqueta="Prácticas totales" valor={practicas.data.total_practicas} />
                <Metrica etiqueta="Análisis hoy" valor={practicas.data.analisis_hoy} />
                <Metrica etiqueta="Postulantes que practicaron" valor={practicas.data.postulantes_con_practicas} />
                <div className="rounded-xl border border-linea bg-superficie p-4">
                  <p className="text-sm text-suave">Por estado</p>
                  <ul className="mt-2 space-y-1 text-[15px]">
                    {Object.entries(practicas.data.por_estado).map(([k, v]) => (
                      <li key={k} className="flex justify-between gap-2"><span>{etiquetaEstado(k)}</span><span className="num font-semibold">{v}</span></li>
                    ))}
                    {Object.keys(practicas.data.por_estado).length === 0 && <li className="text-suave">Sin datos</li>}
                  </ul>
                </div>
              </div>
              <Tarjeta>
                <h3 className="font-bold">Puntaje promedio por tipo</h3>
                {practicas.data.por_tipo.length === 0 ? <p className="mt-3 text-suave">Aún no hay prácticas.</p> : (
                  <div className="mt-4 h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={practicas.data.por_tipo} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid stroke="#d9dee6" vertical={false} />
                        <XAxis dataKey="tipo" tick={{ fontSize: 13, fill: '#5b6779' }} tickLine={false} axisLine={{ stroke: '#d9dee6' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#5b6779' }} tickLine={false} axisLine={false} />
                        <Tooltip
                          formatter={(v, _n, item) => [`${fmtNum(Number(v))} puntos (${(item.payload as { practicas: number }).practicas} prácticas)`, 'Promedio']}
                          contentStyle={{ borderRadius: 8, border: '1px solid #d9dee6' }}
                        />
                        <Bar dataKey="puntaje_promedio" fill="#0E7C7B" radius={[6, 6, 0, 0]} maxBarSize={56} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Tarjeta>
            </div>
          )}
        </section>

        <section aria-labelledby="h-banco">
          <h2 id="h-banco" className="mb-3 text-lg font-bold">Banco de preguntas</h2>
          {banco.error ? <Aviso>{banco.error}</Aviso> : !banco.data ? <Cargando /> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {banco.data.preguntasActivasPorTipo.map((c) => (
                <Metrica key={c.tipo} etiqueta={`Preguntas activas · ${c.tipo}`} valor={c.cantidad} />
              ))}
              <Metrica
                etiqueta="Propuestas en revisión"
                valor={banco.data.propuestasEnRevision}
                detalle={banco.data.propuestasEnRevision > 0 ? <Link to="/admin/propuestas" className="font-semibold text-petroleo hover:underline">Revisarlas</Link> : `${banco.data.propuestasAprobadas} aprobadas · ${banco.data.propuestasRechazadas} rechazadas`}
              />
            </div>
          )}
        </section>
      </div>
    </>
  )
}
