import { describe, expect, it, vi, afterEach } from 'vitest'
import { api, ApiError, setTokenProvider } from './api'
import { decodeJwt } from './jwt'
import { fmtDuracion, etiquetaEstado } from './format'

function b64url(obj: object) {
  return btoa(JSON.stringify(obj)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
}

afterEach(() => vi.unstubAllGlobals())

describe('api', () => {
  it('convierte el cuerpo {error,status} en ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Acceso denegado', status: 403 }), { status: 403 })))
    await expect(api('/api/banco/preguntas')).rejects.toMatchObject({ status: 403, message: 'Acceso denegado' })
  })

  it('envía el token y arma la query sin valores vacíos', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }))
    vi.stubGlobal('fetch', f)
    setTokenProvider(() => 'abc')
    await api('/api/practicas', { query: { page: 0, tipo: '', estado: undefined } })
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/api\/practicas\?page=0$/)
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc')
    setTokenProvider(() => null)
  })

  it('un fallo de red se informa como status 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    const err = (await api('/x').catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(0)
  })
})

describe('jwt', () => {
  it('lee rol, mcp y exp', () => {
    const t = `${b64url({ alg: 'HS256' })}.${b64url({ sub: 'u1', rol: 'POSTULANTE', mcp: true, exp: 100 })}.firma`
    expect(decodeJwt(t)).toMatchObject({ sub: 'u1', rol: 'POSTULANTE', mcp: true, exp: 100 })
  })
  it('devuelve null con un token mal formado', () => {
    expect(decodeJwt('basura')).toBeNull()
  })
})

describe('format', () => {
  it('formatea duraciones', () => {
    expect(fmtDuracion(95)).toBe('1:35')
    expect(fmtDuracion(7)).toBe('0:07')
  })
  it('traduce estados', () => {
    expect(etiquetaEstado('pendiente_analisis')).toBe('Pendiente de análisis')
    expect(etiquetaEstado('desconocido')).toBe('desconocido')
  })
})
