import { useEffect, useMemo, useRef, useState } from 'react'
import { Clock, Mic, RefreshCw, Search, Shuffle, Square } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { etiquetaNivel, fmtReloj } from '../../lib/format'
import { useRecorder } from '../../lib/useRecorder'
import { AreaTexto, Aviso, Boton, Cargando, TipoBadge, cx, mensajeDe, useApi } from '../../components/ui'
import type { Practica, PracticaIniciada, PreguntaSugerida, Tipo } from '../../types'

export default function Simulador() {
  const [params, setParams] = useSearchParams()
  const tipos = useApi<Tipo[]>('/api/banco/tipos')
  const [tipo, setTipo] = useState<string | null>(null)
  const [practica, setPractica] = useState<PracticaIniciada | null>(null)
  const [pidiendo, setPidiendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const auto = useRef(false)
  // Mientras hay una grabación en curso o lista para enviar, no se cambia de tipo por accidente.
  const [grabandoAhora, setGrabandoAhora] = useState(false)
  const [modo, setModo] = useState<'tipo' | 'tema'>('tipo')

  async function elegir(id: string, idPregunta?: string) {
    setTipo(id); setError(null); setPidiendo(true); setPractica(null)
    try {
      setPractica(await api<PracticaIniciada>('/api/practicas', { body: idPregunta ? { id_tipo: id, id_pregunta: idPregunta } : { id_tipo: id } }))
      setParams({ tipo: id }, { replace: true })
    } catch (e) {
      setError(mensajeDe(e))
    } finally {
      setPidiendo(false)
    }
  }

  // Si se llega desde "Practicar técnica →", se pide la pregunta de ese tipo una sola vez.
  useEffect(() => {
    const t = params.get('tipo')
    if (!auto.current && t && tipos.data?.some((x) => x.id === t)) {
      auto.current = true
      void elegir(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipos.data])

  return (
    <div className="sim-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.35rem', fontWeight: 700 }}>Simulación de Entrevista</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Elige una pregunta, léela y graba tu respuesta en voz alta.</p>
        </div>
        <Link to="/postulante" className="btn btn-outline btn-sm">← Volver al panel</Link>
      </div>

      <div className="modo-tabs" role="tablist" aria-label="Cómo elegir la pregunta">
        <button role="tab" type="button" aria-selected={modo === 'tipo'} className={cx('modo-tab', modo === 'tipo' && 'activa')} onClick={() => setModo('tipo')}>
          <Shuffle size={17} aria-hidden /> Pregunta al azar por tipo
        </button>
        <button role="tab" type="button" aria-selected={modo === 'tema'} className={cx('modo-tab', modo === 'tema' && 'activa')} onClick={() => setModo('tema')}>
          <Search size={17} aria-hidden /> Buscar por tema
        </button>
      </div>

      {modo === 'tema' ? (
        <BuscarTema tipos={tipos.data ?? []} bloqueado={pidiendo || grabandoAhora} actual={practica?.id_pregunta}
          onElegir={(q) => elegir(q.tipo.id, q.id)} />
      ) : tipos.error ? <Aviso>{tipos.error}</Aviso> : !tipos.data ? <Cargando /> : (
        <fieldset className="tipo-selector">
          <legend>Elige el tipo de entrevista</legend>
          <div className="tipo-opciones">
            {tipos.data.map((t) => (
              <button key={t.id} type="button" className={cx('tipo-opcion', tipo === t.id && 'activa')} aria-pressed={tipo === t.id}
                disabled={pidiendo || (grabandoAhora && tipo !== t.id)} onClick={() => elegir(t.id)}>
                <strong>{t.nombre}</strong>
                <span>{t.descripcion}</span>
              </button>
            ))}
          </div>
          <p className="tipo-nota">Te damos una pregunta al azar entre las activas de ese tipo. Si no te convence, pide otra.</p>
        </fieldset>
      )}

      {error && <Aviso>{error}</Aviso>}

      {pidiendo ? <div className="question-box"><Cargando texto="Buscando una pregunta…" /></div>
        : !practica ? (
          <div className="question-box" style={{ textAlign: 'center' }}>
            <h2 className="question-heading" style={{ marginBottom: '0.5rem' }}>Aquí aparecerá tu pregunta</h2>
            <p className="text-muted" style={{ fontSize: '0.9rem' }}>{modo === 'tipo' ? 'Elige uno de los tres tipos de arriba para empezar.' : 'Escribe qué quieres estudiar y elige una de las preguntas que encontremos.'}</p>
          </div>
        ) : <Respuesta key={practica.id_practica} practica={practica} onOtra={() => tipo && elegir(tipo)} onGrabando={setGrabandoAhora} />}
    </div>
  )
}

function BuscarTema({ tipos, bloqueado, actual, onElegir }: {
  tipos: Tipo[]; bloqueado: boolean; actual?: string; onElegir: (q: PreguntaSugerida) => void
}) {
  const [texto, setTexto] = useState('')
  const [tipo, setTipo] = useState('')
  const [buscado, setBuscado] = useState<string | null>(null)
  const [resultados, setResultados] = useState<PreguntaSugerida[] | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function buscar(e: React.FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    setCargando(true); setError(null)
    try {
      setResultados(await api<PreguntaSugerida[]>('/api/banco/preguntas/sugeridas', { query: { q: texto.trim(), tipo } }))
      setBuscado(texto.trim())
    } catch (err) { setError(mensajeDe(err)) }
    finally { setCargando(false) }
  }

  return (
    <section className="tema-buscador" aria-label="Buscar preguntas por tema">
      <form onSubmit={buscar} className="tema-form">
        <div className="form-group" style={{ flex: 1, minWidth: 220, marginBottom: 0 }}>
          <label className="form-label" htmlFor="tema">¿Qué quieres estudiar?</label>
          <input id="tema" className="form-input" type="search" placeholder="Ej. bases de datos, seguridad web, trabajo en equipo"
            value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={120} />
        </div>
        <div className="form-group" style={{ width: 180, marginBottom: 0 }}>
          <label className="form-label" htmlFor="tema-tipo">Tipo</label>
          <select id="tema-tipo" className="form-select" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Cualquier tipo</option>
            {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </div>
        <Boton type="submit" cargando={cargando} disabled={!texto.trim()}><Search size={16} aria-hidden /> Buscar</Boton>
      </form>

      {error && <Aviso>{error}</Aviso>}
      {resultados && (resultados.length === 0 ? (
        <p className="tema-vacio">No encontramos preguntas sobre "{buscado}". Prueba con otra palabra (por ejemplo, el nombre de una tecnología o una habilidad) o usa la pregunta al azar por tipo.</p>
      ) : (
        <>
          <p className="tema-conteo" role="status">{resultados.length === 1 ? '1 pregunta relacionada' : `${resultados.length} preguntas relacionadas`} con "{buscado}", de la más a la menos relacionada:</p>
          <ul className="tema-resultados">
            {resultados.map((q) => (
              <li key={q.id} className={cx(actual === q.id && 'activa')}>
                <div>
                  <div className="tema-badges"><TipoBadge nombre={q.tipo.nombre} /><span className="badge badge-gray">{etiquetaNivel(q.nivel)}</span></div>
                  <p>{q.enunciado}</p>
                </div>
                {actual === q.id
                  ? <span className="tema-elegida">Practicando</span>
                  : <Boton variante="outline" sm disabled={bloqueado} onClick={() => onElegir(q)}>Practicar esta</Boton>}
              </li>
            ))}
          </ul>
        </>
      ))}
    </section>
  )
}

function Respuesta({ practica, onOtra, onGrabando }: { practica: PracticaIniciada; onOtra: () => void; onGrabando: (v: boolean) => void }) {
  const nav = useNavigate()
  const lim = practica.limites_grabacion
  const rec = practica.tiempo_recomendado
  const g = useRecorder(lim.max_seg)
  const [archivo, setArchivo] = useState<{ blob: Blob; nombre: string; seg: number } | null>(null)
  const [textoSimulado, setTextoSimulado] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<Practica | null>(null)
  const [error, setError] = useState<string | null>(null)

  const audio = archivo?.blob ?? g.audio
  const duracion = archivo?.seg ?? g.segundos
  const grabando = g.estado === 'grabando'
  useEffect(() => { onGrabando(grabando || !!audio) }, [grabando, audio, onGrabando])
  useEffect(() => () => onGrabando(false), [onGrabando])
  const valida = !!audio && duracion >= lim.min_seg && duracion <= lim.max_seg
  const audioUrl = useMemo(() => (audio ? URL.createObjectURL(audio) : null), [audio])
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl) }, [audioUrl])

  function elegirArchivo(f: File | undefined) {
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

  function regrabar() { setArchivo(null); g.descartar(); setError(null) }

  async function finalizar() {
    if (!audio) return
    setEnviando(true); setError(null)
    const form = new FormData()
    const ext = audio.type.includes('ogg') ? 'ogg' : audio.type.includes('mp4') ? 'm4a' : audio.type.includes('wav') ? 'wav' : 'webm'
    form.append('audio', audio, archivo?.nombre ?? `respuesta.${ext}`)
    form.append('duracion_seg', String(duracion))
    if (textoSimulado.trim()) form.append('texto_simulado', textoSimulado.trim())
    try {
      const r = await api<Practica>(`/api/practicas/${practica.id_practica}/audio`, { form, method: 'POST' })
      if (r.estado === 'analizada') nav(`/practicas/${r.id_practica}`)
      else setResultado(r)
    } catch (e) {
      setError(mensajeDe(e))
    } finally {
      setEnviando(false)
    }
  }

  async function reintentar() {
    setEnviando(true); setError(null)
    try {
      const r = await api<Practica>(`/api/practicas/${practica.id_practica}/reintentar`, { method: 'POST' })
      if (r.estado === 'analizada') nav(`/practicas/${r.id_practica}`)
      else setResultado(r)
    } catch (e) { setError(mensajeDe(e)) }
    finally { setEnviando(false) }
  }

  const pos = (s: number) => `${Math.min(100, (s / lim.max_seg) * 100)}%`
  const estadoTexto = grabando
    ? (g.segundos < lim.min_seg ? `Grabando… habla con claridad. Mínimo ${lim.min_seg} segundos.` : 'Grabando… habla con claridad a tu micrófono.')
    : g.estado === 'pidiendo' ? 'Esperando permiso del micrófono…'
    : audio ? (duracion < lim.min_seg ? `La respuesta dura ${duracion} s: debe durar al menos ${lim.min_seg} s. Graba de nuevo.` : `Grabación lista (${duracion} segundos). Lista para procesar.`)
    : 'Presiona el micrófono para comenzar a hablar'

  return (
    <>
      <div className="question-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div className="question-tag" style={{ marginBottom: 0 }}>Categoría: {practica.tipo_nombre} · Nivel {etiquetaNivel(practica.nivel)}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Tiempo recomendado: {rec.min_seg} a {rec.max_seg} segundos</div>
        </div>
        <h2 className="question-heading">"{practica.enunciado_pregunta}"</h2>
        <div className="question-hint">
          <strong>Antes de empezar:</strong> responde en voz alta; la grabación debe durar entre {lim.min_seg} segundos y {lim.max_seg / 60} minutos.
          {' '}Hoy puedes enviar <strong>{practica.analisis_restantes_hoy}</strong> {practica.analisis_restantes_hoy === 1 ? 'respuesta más' : 'respuestas más'} para evaluar (límite de 10 por día).
        </div>
        {!grabando && !audio && (
          <div style={{ marginTop: '1rem' }}>
            <Boton variante="outline" sm onClick={onOtra}><RefreshCw size={15} aria-hidden /> Darme otra pregunta</Boton>
          </div>
        )}
      </div>

      <div className="recording-panel">
        {resultado ? (
          <div className="result-panel">
            <div className="status-icon-circle status-icon-warning" aria-hidden><Clock size={28} /></div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.4rem' }}>Tu respuesta quedó pendiente de análisis</h3>
            <p className="text-muted" style={{ fontSize: '0.875rem', marginBottom: '1.25rem' }}>{resultado.mensaje ?? 'El análisis no se completó. Puedes reintentarlo durante las próximas 24 horas.'}</p>
            {error && <Aviso>{error}</Aviso>}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              {resultado.estado === 'pendiente_analisis' && <Boton onClick={reintentar} cargando={enviando}>Reintentar análisis</Boton>}
              <Link to="/historial" className="btn btn-outline">Ver historial</Link>
              <Boton variante="outline" onClick={onOtra}>Practicar otra pregunta</Boton>
            </div>
          </div>
        ) : (
          <>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Grabación de Audio</div>
            <div className="timer-clean" aria-live="off">{fmtReloj(archivo ? archivo.seg : g.segundos)}</div>
            <div className="time-track" aria-hidden>
              <div className="time-track-range" style={{ left: pos(rec.min_seg), width: `calc(${pos(rec.max_seg)} - ${pos(rec.min_seg)})` }} />
              <div className="time-track-fill" style={{ width: pos(archivo ? archivo.seg : g.segundos) }} />
            </div>
            <div className="time-legend">Franja amarilla: tiempo recomendado · Máximo {fmtReloj(lim.max_seg)}</div>

            {!audio && (
              <div>
                <button className={cx('record-btn-clean', grabando && 'is-recording')} onClick={grabando ? g.detener : g.iniciar}
                  disabled={g.estado === 'pidiendo'} aria-label={grabando ? 'Detener grabación' : 'Iniciar grabación'} title={grabando ? 'Detener grabación' : 'Iniciar grabación'}
                  style={grabando ? { transform: `scale(${1 + g.nivel * 0.12})` } : undefined}>
                  {grabando ? <Square size={28} fill="currentColor" /> : <Mic size={32} />}
                </button>
              </div>
            )}
            <div className={cx('record-hint', grabando && 'recording')} role="status">{estadoTexto}</div>

            {g.error && <Aviso>{g.error}</Aviso>}
            {error && <Aviso>{error}</Aviso>}

            {audio && (
              <>
                {audioUrl && <audio controls src={audioUrl} style={{ width: '100%', maxWidth: 420, marginBottom: '0.5rem' }} />}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                  <Boton variante="outline" onClick={regrabar}>Descartar y regrabar</Boton>
                  <Boton onClick={finalizar} disabled={!valida}>Finalizar y ver evaluación →</Boton>
                </div>
              </>
            )}

            <details className="extra-panel">
              <summary>¿No tienes micrófono? Sube un archivo de audio</summary>
              <div style={{ marginTop: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="archivo-audio">Archivo de audio (de {lim.min_seg} a {lim.max_seg} segundos)</label>
                  <input id="archivo-audio" type="file" accept="audio/*" className="form-input" onChange={(e) => elegirArchivo(e.target.files?.[0])} disabled={grabando} />
                </div>
                <AreaTexto etiqueta="Texto simulado (opcional)" ayuda="Solo se usa si el backend tiene el transcriptor de prueba (mock): reemplaza la transcripción del audio."
                  value={textoSimulado} onChange={(e) => setTextoSimulado(e.target.value)} rows={3} />
              </div>
            </details>
          </>
        )}
      </div>

      {enviando && !resultado && (
        <div className="modal-overlay active" role="dialog" aria-modal="true" aria-label="Procesando">
          <div className="modal-box-clean" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
                        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.4rem' }}>Procesando tu grabación</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>Transcribiendo respuesta y calculando métricas de ritmo y muletillas. Puede tardar hasta un minuto…</p>
            <div style={{ display: 'flex', justifyContent: 'center' }}><span className="spinner" /></div>
          </div>
        </div>
      )}
    </>
  )
}
