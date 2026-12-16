import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, setActivityHandler, setTokenProvider, setUnauthorizedHandler } from '../lib/api'
import { decodeJwt } from '../lib/jwt'
import type { LoginResponse, UsuarioInfo } from '../types'

const CLAVE = 'interviewai.sesion'
/** Se renueva el token cuando le quedan menos de 50 de sus 60 minutos y hubo actividad reciente (RNF-03). */
const RENOVAR_SI_QUEDAN_MS = 50 * 60_000
const ACTIVIDAD_RECIENTE_MS = 5 * 60_000

interface Sesion { token: string; usuario: UsuarioInfo; expira: number }

interface AuthValue {
  usuario: UsuarioInfo | null
  token: string | null
  aviso: string | null
  iniciar: (r: LoginResponse) => void
  salir: (aviso?: string) => void
  limpiarAviso: () => void
}

const Ctx = createContext<AuthValue | null>(null)

function leer(): Sesion | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as Sesion | null
    return s && s.expira > Date.now() ? s : null
  } catch {
    return null
  }
}

function desdeRespuesta(r: LoginResponse): Sesion {
  const exp = decodeJwt(r.token)?.exp
  return { token: r.token, usuario: r.usuario, expira: exp ? exp * 1000 : Date.now() + r.expiraEnSegundos * 1000 }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(leer)
  const [aviso, setAviso] = useState<string | null>(null)
  const ref = useRef(sesion)
  const ultimaActividad = useRef(Date.now())
  const renovando = useRef(false)

  const guardar = useCallback((s: Sesion | null) => {
    ref.current = s
    setSesion(s)
    if (s) sessionStorage.setItem(CLAVE, JSON.stringify(s))
    else sessionStorage.removeItem(CLAVE)
  }, [])

  const salir = useCallback((msg?: string) => {
    guardar(null)
    setAviso(msg ?? null)
  }, [guardar])

  const iniciar = useCallback((r: LoginResponse) => {
    setAviso(null)
    guardar(desdeRespuesta(r))
  }, [guardar])

  const renovarSiHaceFalta = useCallback(async () => {
    const s = ref.current
    if (!s || renovando.current) return
    if (s.expira - Date.now() > RENOVAR_SI_QUEDAN_MS) return
    if (Date.now() - ultimaActividad.current > ACTIVIDAD_RECIENTE_MS) return
    renovando.current = true
    try {
      const r = await api<LoginResponse>('/api/auth/refresh', { method: 'POST' })
      guardar(desdeRespuesta(r))
    } catch {
      /* si falla, el vencimiento cerrará la sesión */
    } finally {
      renovando.current = false
    }
  }, [guardar])

  useEffect(() => {
    setTokenProvider(() => ref.current?.token ?? null)
    setUnauthorizedHandler(() => salir('Tu sesión terminó. Inicia sesión de nuevo.'))
    setActivityHandler(() => { ultimaActividad.current = Date.now() })
  }, [salir])

  useEffect(() => {
    const marcar = () => { ultimaActividad.current = Date.now() }
    const eventos = ['pointerdown', 'keydown', 'scroll'] as const
    eventos.forEach((e) => window.addEventListener(e, marcar, { passive: true }))
    const id = window.setInterval(() => {
      const s = ref.current
      if (!s) return
      if (Date.now() >= s.expira) salir('Tu sesión venció tras 60 minutos sin actividad.')
      else void renovarSiHaceFalta()
    }, 30_000)
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, marcar))
      window.clearInterval(id)
    }
  }, [renovarSiHaceFalta, salir])

  const value = useMemo<AuthValue>(() => ({
    usuario: sesion?.usuario ?? null,
    token: sesion?.token ?? null,
    aviso,
    iniciar,
    salir,
    limpiarAviso: () => setAviso(null),
  }), [sesion, aviso, iniciar, salir])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth fuera de AuthProvider')
  return v
}

export function rutaInicio(u: UsuarioInfo | null): string {
  if (!u) return '/login'
  if (u.debeCambiarPassword) return '/cambiar-password'
  return u.rol === 'POSTULANTE' ? '/postulante' : u.rol === 'RECLUTADOR' ? '/reclutador' : '/admin'
}
