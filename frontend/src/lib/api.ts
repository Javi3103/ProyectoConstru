export const API_URL: string = (import.meta.env?.VITE_API_URL as string | undefined) ?? ''

export class ApiError extends Error {
  status: number
  campos?: Record<string, string>
  constructor(status: number, message: string, campos?: Record<string, string>) {
    super(message)
    this.status = status
    this.campos = campos
  }
}

type Query = Record<string, string | number | boolean | null | undefined>

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  form?: FormData
  query?: Query
  signal?: AbortSignal
}

let tokenProvider: () => string | null = () => null
let onUnauthorized: (msg: string) => void = () => {}
let onActivity: () => void = () => {}

export function setTokenProvider(fn: () => string | null) { tokenProvider = fn }
export function setUnauthorizedHandler(fn: (msg: string) => void) { onUnauthorized = fn }
export function setActivityHandler(fn: () => void) { onActivity = fn }

function buildUrl(path: string, query?: Query) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
  }
  const s = qs.toString()
  return `${API_URL}${path}${s ? `?${s}` : ''}`
}

const MENSAJES: Record<number, string> = {
  0: 'No se pudo conectar con el servidor. Revisa que el backend esté encendido.',
  413: 'El audio supera el tamaño permitido.',
  500: 'El servidor no respondió. Revisa que el backend esté encendido.',
  429: 'Demasiadas peticiones seguidas. Espera un minuto e inténtalo de nuevo.',
  502: 'Un servicio interno no respondió. Intenta de nuevo en unos segundos.',
  503: 'El servicio no está disponible en este momento.',
}

export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = tokenProvider()
  if (token) headers.Authorization = `Bearer ${token}`
  let body: BodyInit | undefined
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }

  let res: Response
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? (body ? 'POST' : 'GET'),
      headers,
      body,
      signal: opts.signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, MENSAJES[0])
  }

  const text = await res.text()
  let data: unknown = null
  if (text) {
    try { data = JSON.parse(text) } catch { data = text }
  }

  if (!res.ok) {
    const d = (data && typeof data === 'object' ? data : {}) as { error?: string; message?: string; campos?: Record<string, string> }
    const msg = d.error ?? d.message ?? MENSAJES[res.status] ?? `Error ${res.status}`
    if (res.status === 401 && token) onUnauthorized(msg)
    throw new ApiError(res.status, msg, d.campos)
  }
  if (token) onActivity()
  return data as T
}
