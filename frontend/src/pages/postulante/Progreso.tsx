import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtFechaCorta, fmtNum } from '../../lib/format'
import { Aviso, Cargando, Encabezado, Metrica, Selector, Tarjeta, Vacio, useApi } from '../../components/ui'
import type { Progreso as TProgreso, Tipo } from '../../types'

function Grafico({ titulo, datos, clave, color, dominio, unidad }: {
  titulo: string; datos: Record<string, unknown>[]; clave: string; color: string; dominio?: [number, number]; unidad: string
}) {
  return (
    <Tarjeta>
      <h2 className="text-lg font-bold">{titulo}</h2>
      <div className="mt-4 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={datos} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="#d9dee6" vertical={false} />
            <XAxis dataKey="etiqueta" tick={{ fontSize: 12, fill: '#5b6779' }} tickLine={false} axisLine={{ stroke: '#d9dee6' }} />
            <YAxis domain={dominio ?? ['auto', 'auto']} tick={{ fontSize: 12, fill: '#5b6779' }} tickLine={false} axisLine={false} />
            <Tooltip
              formatter={(v) => [`${fmtNum(Number(v))} ${unidad}`, titulo]}
              contentStyle={{ borderRadius: 8, border: '1px solid #d9dee6', fontFamily: 'Public Sans' }}
            />
            <Line type="monotone" dataKey={clave} stroke={color} strokeWidth={2.5} dot={{ r: 3.5, fill: color }} activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Tarjeta>
  )
}

function Porcentaje({ v }: { v: number | null | undefined }) {
  if (v == null) return <>—</>
  return <>{v > 0 ? '+' : ''}{fmtNum(v)} %</>
}

export default function Progreso() {
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const [tipo, setTipo] = useState('')
  const prog = useApi<TProgreso>('/api/practicas/progreso', { query: { tipo } }, [tipo])
  const datos = (prog.data?.serie ?? []).map((p, i) => ({ ...p, etiqueta: `${i + 1}. ${fmtFechaCorta(p.fecha)}` }))
  const ultimo = prog.data?.serie.at(-1)

  return (
    <>
      <Encabezado
        titulo="Mi progreso"
        descripcion="Cómo cambian tu puntaje, tus muletillas y tu ritmo entre prácticas."
        acciones={
          <Selector etiqueta="Tipo de entrevista" value={tipo} onChange={(e) => setTipo(e.target.value)} className="min-w-56">
            <option value="">Todos los tipos</option>
            {tipos.data?.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </Selector>
        }
      />

      {prog.cargando && !prog.data ? <Cargando /> : prog.error ? <Aviso>{prog.error}</Aviso> : prog.data && (
        prog.data.total_practicas === 0 ? (
          <Vacio titulo="Todavía no hay prácticas analizadas" accion={<Link to="/practicar" className="font-semibold text-petroleo hover:underline">Hacer tu primera práctica</Link>}>
            Tu progreso aparece aquí después de tu primer análisis.
          </Vacio>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metrica etiqueta="Prácticas analizadas" valor={prog.data.total_practicas} />
              <Metrica etiqueta="Último puntaje" valor={ultimo?.puntaje_general ?? '—'} detalle="de 100" />
              <Metrica etiqueta="Mejora del puntaje" valor={<Porcentaje v={prog.data.mejora?.puntaje_pct} />} detalle={prog.data.mejora ? 'Primeras 3 frente a últimas 3' : undefined} />
              <Metrica etiqueta="Menos muletillas" valor={<Porcentaje v={prog.data.mejora?.reduccion_muletillas_pct} />}
                detalle={prog.data.mejora?.ritmo_en_rango_ultimas_3 == null ? undefined : prog.data.mejora.ritmo_en_rango_ultimas_3 ? 'Tu ritmo está en rango' : 'Tu ritmo aún no está en rango'} />
            </div>
            {prog.data.mensaje && <Aviso tipo="info">{prog.data.mensaje}</Aviso>}
            <Grafico titulo="Puntaje general" datos={datos} clave="puntaje_general" color="#0E7C7B" dominio={[0, 100]} unidad="puntos" />
            <div className="grid gap-6 lg:grid-cols-2">
              <Grafico titulo="Muletillas por minuto" datos={datos} clave="muletillas_por_min" color="#B8862B" unidad="por min" />
              <Grafico titulo="Palabras por minuto" datos={datos} clave="palabras_por_min" color="#1B2A41" unidad="ppm" />
            </div>
          </div>
        )
      )}
    </>
  )
}
