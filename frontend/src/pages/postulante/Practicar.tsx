import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mic, RotateCcw, Square, Upload } from 'lucide-react'
import { api } from '../../lib/api'
import { etiquetaNivel, fmtDuracion } from '../../lib/format'
import { useRecorder } from '../../lib/useRecorder'
import { AnilloGrabacion, Escala, colorPuntaje } from '../../components/Practica'
import { AreaTexto, Aviso, Boton, Cargando, Encabezado, Estado, Tarjeta, cx, mensajeDe, useApi } from '../../components/ui'
import type { Practica, PracticaIniciada, Tipo } from '../../types'

type Paso = 'elegir' | 'responder' | 'resultado'

export default function Practicar() {
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const [paso, setPaso] = useState<Paso>('elegir')
  const [tipo, setTipo] = useState<string | null>(null)
  const [nervios, setNervios] = useState<number | null>(null)
  const [practica, setPractica] = useState<PracticaIniciada | null>(null)
  const [resultado, setResultado] = useState<Practica | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function empezar() {
    if (!tipo) return
    setCargando(true); setError(null)
    try {
      setPractica(await api<PracticaIniciada>('/api/practicas', { body: { id_tipo: tipo, nerviosismo_antes: nervios } }))
      setPaso('responder')
    } catch (e) {
      setError(mensajeDe(e))
    } finally {
      setCargando(false)
    }
  }

  function reiniciar() {
    setPaso('elegir'); setPractica(null); setResultado(null); setError(null)
  }

  return (
    <>
      <Encabezado
        titulo="Practicar"
        descripcion="Elige el tipo de entrevista, responde la pregunta en voz alta y recibe tu evaluación."
      />

      {paso === 'elegir' && (
        <Tarjeta className="max-w-3xl">
          {tipos.cargando ? <Cargando /> : tipos.error ? <Aviso>{tipos.error}</Aviso> : (
            <div className="space-y-6">
              <fieldset>
                <legend className="mb-3 font-titulo text-lg font-semibold">Tipo de entrevista</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {tipos.data?.map((t) => (
                    <label key={t.id} className={cx(
                      'flex cursor-pointer flex-col rounded-xl border-2 p-4 transition-colors',
                      tipo === t.id ? 'border-petroleo bg-petroleo-claro' : 'border-linea hover:border-tinta/30',
                    )}>
                      <input type="radio" name="tipo" className="sr-only" checked={tipo === t.id} onChange={() => setTipo(t.id)} />
                      <span className="font-titulo text-lg font-bold">{t.nombre}</span>
                      <span className="mt-1 text-sm text-suave">{t.descripcion}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Escala etiqueta="¿Cómo te sientes antes de empezar? (opcional)" valor={nervios} onCambio={setNervios} />
              {error && <Aviso>{error}</Aviso>}
              <Boton onClick={empezar} disabled={!tipo} cargando={cargando}>Ver la pregunta</Boton>
            </div>
          )}
        </Tarjeta>
      )}

      {paso === 'responder' && practica && (
        <Responder
          practica={practica}
          onCancelar={reiniciar}
          onEnviada={(p) => { setResultado(p); setPaso('resultado') }}
        />
      )}

      {paso === 'resultado' && resultado && (
        <Resultado practica={resultado} onOtra={reiniciar} onActualizar={setResultado} />
      )}
    </>
  )
}

function Responder({ practica, onEnviada, onCancelar }: { practica: PracticaIniciada; onEnviada: (p: Practica) => void; onCancelar: () => void }) {
  const lim = practica.limites_grabacion
  const g = useRecorder(lim.max_seg)
  const [archivo, setArchivo] = useState<{ blob: Blob; nombre: string; seg: number } | null>(null)
  const [textoSimulado, setTextoSimulado] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const audio = archivo?.blob ?? g.audio
  const duracion = archivo?.seg ?? g.segundos
  const valida = !!audio && duracion >= lim.min_seg && duracion <= lim.max_seg
  const audioUrl = useMemo(() => (audio ? URL.createObjectURL(audio) : null), [audio])
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl) }, [audioUrl])

  async function elegirArchivo(f: File | undefined) {
    if (!f) return
    setError(null)
    const url = URL.createObjectURL(f)
    const el = new Audio()
    el.preload = 'metadata'
    el.src = url
    el.onloadedmetadata = () => {
      const seg = Number.isFinite(el.duration) ? Math.round(el.duration) : 0
      URL.revokeObjectURL(url)
      if (!seg) setError('No se pudo leer la duración del archivo. Prueba con otro formato (mp3, wav, webm).')
      setArchivo({ blob: f, nombre: f.name, seg })
      g.descartar()
    }
    el.onerror = () => { URL.revokeObjectURL(url); setError('El archivo no parece ser un audio válido.') }
  }

  async function enviar() {
    if (!audio) return
    setEnviando(true); setError(null)
    const form = new FormData()
    const ext = audio.type.includes('ogg') ? 'ogg' : audio.type.includes('mp4') ? 'm4a' : 'webm'
    form.append('audio', audio, archivo?.nombre ?? `respuesta.${ext}`)
    form.append('duracion_seg', String(duracion))
    if (textoSimulado.trim()) form.append('texto_simulado', textoSimulado.trim())
    try {
      onEnviada(await api<Practica>(`/api/practicas/${practica.id_practica}/audio`, { form, method: 'POST' }))
    } catch (e) {
      setError(mensajeDe(e))
      setEnviando(false)
    }
  }

  if (enviando) {
    return (
      <Tarjeta className="max-w-3xl text-center">
        <Cargando texto="Analizando tu respuesta. Puede tardar hasta un minuto…" />
      </Tarjeta>
    )
  }

  const grabando = g.estado === 'grabando'
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Tarjeta>
        <div className="flex flex-wrap items-center gap-2 text-sm text-suave">
          <span className="font-semibold text-tinta">{practica.tipo_nombre}</span>
          <span aria-hidden>·</span>
          <span>{etiquetaNivel(practica.nivel)}</span>
          <span aria-hidden>·</span>
          <span>Te quedan {practica.analisis_restantes_hoy} análisis hoy</span>
        </div>
        <h2 className="mt-4 text-[26px] font-bold leading-snug sm:text-[30px]">{practica.enunciado_pregunta}</h2>
        <p className="mt-4 text-suave">
          Tiempo recomendado: <span className="num font-semibold text-tinta">{fmtDuracion(practica.tiempo_recomendado.min_seg)} a {fmtDuracion(practica.tiempo_recomendado.max_seg)}</span>.
          La grabación debe durar entre {lim.min_seg} y {lim.max_seg} segundos.
        </p>
        <details className="mt-8 rounded-lg border border-linea px-4 py-3">
          <summary className="cursor-pointer font-semibold">¿Sin micrófono? Sube un archivo de audio</summary>
          <div className="mt-4 space-y-4">
            <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-lg border border-linea px-4 font-semibold hover:border-tinta/40">
              <Upload className="size-4" aria-hidden /> Elegir archivo
              <input type="file" accept="audio/*" className="sr-only" onChange={(e) => elegirArchivo(e.target.files?.[0])} />
            </label>
            {archivo && <p className="text-sm">{archivo.nombre} · <span className="num">{fmtDuracion(archivo.seg)}</span></p>}
            <AreaTexto
              etiqueta="Texto simulado (opcional)"
              ayuda="Solo se usa cuando el backend tiene el proveedor de transcripción de prueba (mock)."
              value={textoSimulado}
              onChange={(e) => setTextoSimulado(e.target.value)}
            />
          </div>
        </details>
      </Tarjeta>

      <Tarjeta className="flex flex-col items-center gap-5">
        <AnilloGrabacion
          segundos={archivo ? archivo.seg : g.segundos}
          maxSeg={lim.max_seg}
          minSeg={lim.min_seg}
          recomendado={practica.tiempo_recomendado}
          grabando={grabando}
          nivel={g.nivel}
        />
        <p className="sr-only" aria-live="polite">{grabando ? 'Grabación iniciada' : g.estado === 'lista' ? `Grabación terminada: ${duracion} segundos` : ''}</p>

        {g.error && <Aviso>{g.error}</Aviso>}
        {error && <Aviso>{error}</Aviso>}
        {audio && duracion < lim.min_seg && <Aviso tipo="info">La respuesta debe durar al menos {lim.min_seg} segundos. Graba de nuevo.</Aviso>}

        <div className="flex w-full flex-col gap-2">
          {grabando ? (
            <Boton variante="peligro" onClick={g.detener}><Square className="size-4" aria-hidden /> Detener</Boton>
          ) : audio ? (
            <>
              {audioUrl && <audio controls src={audioUrl} className="w-full" />}
              <Boton onClick={enviar} disabled={!valida}>Enviar para análisis</Boton>
              <Boton variante="secundario" onClick={() => { setArchivo(null); void g.iniciar() }}><RotateCcw className="size-4" aria-hidden /> Grabar de nuevo</Boton>
            </>
          ) : (
            <Boton onClick={g.iniciar} cargando={g.estado === 'pidiendo'}><Mic className="size-4" aria-hidden /> Empezar a grabar</Boton>
          )}
          <Boton variante="fantasma" onClick={onCancelar} disabled={grabando}>Cambiar de pregunta</Boton>
        </div>
      </Tarjeta>
    </div>
  )
}

function Resultado({ practica, onOtra, onActualizar }: { practica: Practica; onOtra: () => void; onActualizar: (p: Practica) => void }) {
  const [despues, setDespues] = useState<number | null>(practica.nerviosismo_despues)
  const [reintentando, setReintentando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guardarNervios(v: number) {
    setDespues(v)
    try { onActualizar(await api<Practica>(`/api/practicas/${practica.id_practica}/nerviosismo`, { method: 'PATCH', body: { nerviosismo_despues: v } })) }
    catch (e) { setError(mensajeDe(e)) }
  }

  async function reintentar() {
    setReintentando(true); setError(null)
    try { onActualizar(await api<Practica>(`/api/practicas/${practica.id_practica}/reintentar`, { method: 'POST' })) }
    catch (e) { setError(mensajeDe(e)) }
    finally { setReintentando(false) }
  }

  const analizada = practica.estado === 'analizada'
  return (
    <Tarjeta className="max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Estado estado={practica.estado} />
          <h2 className="mt-3 text-xl font-bold">{practica.enunciado_pregunta}</h2>
        </div>
        {analizada && (
          <p className={cx('num font-titulo text-[64px] font-extrabold leading-none', colorPuntaje(practica.puntaje_general))}>
            {practica.puntaje_general}<span className="text-2xl text-suave">/100</span>
          </p>
        )}
      </div>
      {practica.mensaje && <div className="mt-4"><Aviso tipo={analizada ? 'exito' : 'info'}>{practica.mensaje}</Aviso></div>}
      {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
      <div className="mt-6"><Escala etiqueta="¿Cómo te sentiste al terminar?" valor={despues} onCambio={guardarNervios} /></div>
      <div className="mt-6 flex flex-wrap gap-2">
        {analizada && <Link to={`/practicas/${practica.id_practica}`} className="inline-flex min-h-11 items-center rounded-lg bg-petroleo px-4 font-semibold text-white hover:bg-petroleo-oscuro">Ver reporte completo</Link>}
        {practica.estado === 'pendiente_analisis' && <Boton onClick={reintentar} cargando={reintentando}>Reintentar análisis</Boton>}
        <Boton variante="secundario" onClick={onOtra}>Practicar otra pregunta</Boton>
      </div>
    </Tarjeta>
  )
}
