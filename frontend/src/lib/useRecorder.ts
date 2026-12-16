import { useCallback, useEffect, useRef, useState } from 'react'

export type EstadoGrabadora = 'inactiva' | 'pidiendo' | 'grabando' | 'lista' | 'error'

function tipoSoportado(): string | undefined {
  const opciones = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
  return opciones.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t))
}

/** Graba del micrófono con MediaRecorder; se detiene sola al llegar a maxSeg. */
export function useRecorder(maxSeg: number) {
  const [estado, setEstado] = useState<EstadoGrabadora>('inactiva')
  const [segundos, setSegundos] = useState(0)
  const [nivel, setNivel] = useState(0)
  const [audio, setAudio] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const rec = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const ctx = useRef<AudioContext | null>(null)
  const inicio = useRef(0)
  const timer = useRef<number | null>(null)
  const raf = useRef<number | null>(null)
  const chunks = useRef<Blob[]>([])

  const limpiar = useCallback(() => {
    if (timer.current) window.clearInterval(timer.current)
    if (raf.current) cancelAnimationFrame(raf.current)
    timer.current = raf.current = null
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    void ctx.current?.close().catch(() => {})
    ctx.current = null
    setNivel(0)
  }, [])

  const detener = useCallback(() => {
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop()
  }, [])

  const iniciar = useCallback(async () => {
    setError(null)
    setAudio(null)
    setSegundos(0)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setEstado('error')
      setError('Este navegador no puede grabar audio. Usa Chrome, Edge o Firefox actualizados.')
      return
    }
    setEstado('pidiendo')
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      stream.current = s
      const mime = tipoSoportado()
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined)
      chunks.current = []
      r.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data) }
      r.onstop = () => {
        const seg = Math.round((performance.now() - inicio.current) / 1000)
        setSegundos(Math.min(seg, maxSeg))
        setAudio(new Blob(chunks.current, { type: r.mimeType || 'audio/webm' }))
        setEstado('lista')
        limpiar()
      }
      rec.current = r

      // Medidor de volumen para el anillo
      try {
        const ac = new AudioContext()
        const an = ac.createAnalyser()
        an.fftSize = 512
        ac.createMediaStreamSource(s).connect(an)
        ctx.current = ac
        const buf = new Uint8Array(an.fftSize)
        const tick = () => {
          an.getByteTimeDomainData(buf)
          let sum = 0
          for (const v of buf) sum += ((v - 128) / 128) ** 2
          setNivel(Math.min(1, Math.sqrt(sum / buf.length) * 4))
          raf.current = requestAnimationFrame(tick)
        }
        tick()
      } catch { /* sin medidor no pasa nada */ }

      inicio.current = performance.now()
      r.start(1000)
      setEstado('grabando')
      timer.current = window.setInterval(() => {
        const seg = (performance.now() - inicio.current) / 1000
        setSegundos(Math.floor(seg))
        if (seg >= maxSeg) detener()
      }, 250)
    } catch (e) {
      limpiar()
      setEstado('error')
      const n = (e as DOMException).name
      setError(n === 'NotAllowedError' || n === 'SecurityError'
        ? 'No diste permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones y vuelve a intentarlo.'
        : n === 'NotFoundError'
          ? 'No encontramos un micrófono conectado.'
          : 'No se pudo iniciar la grabación.')
    }
  }, [detener, limpiar, maxSeg])

  const descartar = useCallback(() => {
    setAudio(null)
    setSegundos(0)
    setEstado('inactiva')
  }, [])

  useEffect(() => () => {
    if (rec.current && rec.current.state !== 'inactive') {
      rec.current.onstop = null
      rec.current.stop()
    }
    limpiar()
  }, [limpiar])

  return { estado, segundos, nivel, audio, error, iniciar, detener, descartar }
}
