import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { ApiError, api, type ApiOptions } from '../lib/api'
import { etiquetaEstado } from '../lib/format'
import { Building2, Eye, EyeOff, Lock, Mail, Phone, Search, User, type LucideIcon } from 'lucide-react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type Variante = 'primary' | 'outline' | 'dark' | 'danger' | 'success'

export function Boton({ variante = 'primary', sm, cargando, className, children, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; sm?: boolean; cargando?: boolean }) {
  return (
    <button {...rest} disabled={disabled || cargando} aria-busy={cargando || undefined}
      className={cx('btn', `btn-${variante}`, sm && 'btn-sm', className)}>
      {cargando && <span className="spinner" style={{ width: 14, height: 14 }} aria-hidden />}
      {children}
    </button>
  )
}

interface CampoBase { etiqueta: string; ayuda?: ReactNode; error?: string; className?: string }

/** Ícono que corresponde a un campo según su tipo o autocompletado (null: sin ícono). */
export function iconoDeCampo(type?: string, autoComplete?: string): LucideIcon | null {
  if (type === 'password') return Lock
  if (type === 'email') return Mail
  if (type === 'tel') return Phone
  if (type === 'search') return Search
  if (autoComplete && /name/.test(autoComplete)) return User
  if (autoComplete === 'organization') return Building2
  return null
}

export function Campo({ etiqueta, ayuda, error, className, icono, type, ...rest }:
  CampoBase & InputHTMLAttributes<HTMLInputElement> & { icono?: LucideIcon | null }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const esPassword = type === 'password'
  const Icono = icono === undefined ? iconoDeCampo(type, rest.autoComplete) : icono
  return (
    <div className={cx('form-group', className)}>
      <label className="form-label" htmlFor={id}>{etiqueta}</label>
      <div className={cx('campo-control', Icono && 'con-icono', esPassword && 'con-ojo')}>
        {Icono && <Icono className="campo-icono" size={18} aria-hidden />}
        <input id={id} {...rest} type={esPassword && visible ? 'text' : type}
          className={cx('form-input', error && 'invalid')} aria-invalid={!!error || undefined} aria-describedby={error || ayuda ? `${id}-d` : undefined} />
        {esPassword && (
          <button type="button" className="campo-ojo" onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={visible} aria-controls={id}>
            {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </button>
        )}
      </div>
      {(error || ayuda) && <div id={`${id}-d`} className={error ? 'field-error' : 'field-help'}>{error ?? ayuda}</div>}
    </div>
  )
}

export function AreaTexto({ etiqueta, ayuda, error, className, ...rest }: CampoBase & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div className={cx('form-group', className)}>
      <label className="form-label" htmlFor={id}>{etiqueta}</label>
      <textarea id={id} {...rest} className={cx('form-textarea', error && 'invalid')} aria-invalid={!!error || undefined} aria-describedby={error || ayuda ? `${id}-d` : undefined} />
      {(error || ayuda) && <div id={`${id}-d`} className={error ? 'field-error' : 'field-help'}>{error ?? ayuda}</div>}
    </div>
  )
}

export function Selector({ etiqueta, ayuda, error, className, children, ...rest }: CampoBase & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <div className={cx('form-group', className)}>
      <label className="form-label" htmlFor={id}>{etiqueta}</label>
      <select id={id} {...rest} className={cx('form-select', error && 'invalid')}>{children}</select>
      {(error || ayuda) && <div className={error ? 'field-error' : 'field-help'}>{error ?? ayuda}</div>}
    </div>
  )
}

export function Aviso({ tipo = 'error', children, onCerrar }: { tipo?: 'error' | 'success' | 'info' | 'warning'; children: ReactNode; onCerrar?: () => void }) {
  return (
    <div className={`alert alert-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      <div>{children}</div>
      {onCerrar && <button className="alert-close" onClick={onCerrar} aria-label="Cerrar aviso">✕</button>}
    </div>
  )
}

const BADGE_ESTADO: Record<string, string> = {
  analizada: 'badge-green', activa: 'badge-green', aprobada: 'badge-green',
  pendiente_analisis: 'badge-amber', en_revision: 'badge-amber', pendiente_verificacion: 'badge-amber', grabando: 'badge-gray',
  fallida: 'badge-rose', rechazada: 'badge-rose', deshabilitada: 'badge-rose', bloqueada: 'badge-rose', desactivada: 'badge-gray',
}
export function Estado({ estado }: { estado: string }) {
  return <span className={cx('badge', BADGE_ESTADO[estado] ?? 'badge-gray')}>{etiquetaEstado(estado)}</span>
}

const BADGE_TIPO: Record<string, string> = { 'Técnica': 'badge-blue', Conductual: 'badge-green', Situacional: 'badge-amber' }
export function TipoBadge({ nombre }: { nombre: string }) {
  return <span className={cx('badge', BADGE_TIPO[nombre] ?? 'badge-gray')}>{nombre}</span>
}

export function Encabezado({ titulo, descripcion, acciones }: { titulo: string; descripcion?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 className="page-title">{titulo}</h1>
        {descripcion && <p className="page-description">{descripcion}</p>}
      </div>
      {acciones && <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>{acciones}</div>}
    </div>
  )
}

export function Metrica({ titulo, valor, unidad, pista, color, colorPista }: { titulo: string; valor: ReactNode; unidad?: string; pista?: ReactNode; color?: string; colorPista?: string }) {
  return (
    <div className="metric-box">
      <div className="metric-title">{titulo}</div>
      <div className="metric-value num" style={color ? { color } : undefined}>
        {valor}{unidad && <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-muted)' }}> {unidad}</span>}
      </div>
      {pista && <div className="metric-hint" style={colorPista ? { color: colorPista } : undefined}>{pista}</div>}
    </div>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return <div className="loading" role="status"><span className="spinner" aria-hidden /> {texto}</div>
}

export function Vacio({ titulo, children, accion }: { titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="empty-state">
      <strong>{titulo}</strong>
      {children}
      {accion && <div style={{ marginTop: '1rem' }}>{accion}</div>}
    </div>
  )
}

/** Paginación con el estilo del prototipo ("Mostrando 1 - 10 de 24"). */
export function Paginacion({ page, size, total, onPage, nombre = 'registros' }: { page: number; size: number; total: number; onPage: (p: number) => void; nombre?: string }) {
  const paginas = Math.max(1, Math.ceil(total / size))
  if (total === 0) return null
  const desde = page * size + 1
  const hasta = Math.min(total, (page + 1) * size)
  const numeros: (number | '…')[] = []
  for (let i = 0; i < paginas; i++) {
    if (i === 0 || i === paginas - 1 || Math.abs(i - page) <= 1) numeros.push(i)
    else if (numeros[numeros.length - 1] !== '…') numeros.push('…')
  }
  return (
    <div className="pagination-wrap">
      <div>Mostrando <strong>{desde} - {hasta}</strong> de <strong>{total}</strong> {nombre}</div>
      {paginas > 1 && (
        <ul className="pagination" aria-label="Paginación">
          <li><button className={cx('page-btn', page === 0 && 'disabled')} disabled={page === 0} onClick={() => onPage(page - 1)}>Anterior</button></li>
          {numeros.map((n, i) => (
            <li key={i}>{n === '…'
              ? <span className="page-btn disabled">…</span>
              : <button className={cx('page-btn', n === page && 'active')} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n + 1}</button>}
            </li>
          ))}
          <li><button className={cx('page-btn', page >= paginas - 1 && 'disabled')} disabled={page >= paginas - 1} onClick={() => onPage(page + 1)}>Siguiente</button></li>
        </ul>
      )}
    </div>
  )
}

export function Modal({ abierto, titulo, onCerrar, children, ancho = 520 }: { abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode; ancho?: number }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])
  return (
    <dialog ref={ref} className="modal-box-clean" style={{ maxWidth: ancho, width: 'calc(100% - 2rem)' }} onClose={onCerrar} aria-labelledby="modal-titulo">
      {abierto && (
        <>
          <div className="modal-header-clean">
            <h3 id="modal-titulo" style={{ fontSize: '1.15rem', fontWeight: 700 }}>{titulo}</h3>
            <button className="modal-close" onClick={onCerrar} aria-label="Cerrar">✕</button>
          </div>
          {children}
        </>
      )}
    </dialog>
  )
}

/** Carga datos de la API y vuelve a pedirlos cuando cambian las dependencias. */
export function useApi<T>(path: string | null, opts?: ApiOptions, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(!!path)
  const [v, setV] = useState(0)
  useEffect(() => {
    if (!path) { setCargando(false); return }
    const ctrl = new AbortController()
    setCargando(true)
    setError(null)
    api<T>(path, { ...opts, signal: ctrl.signal })
      .then(setData)
      .catch((e) => { if (e.name !== 'AbortError') setError(e instanceof ApiError ? e.message : 'Error inesperado.') })
      .finally(() => { if (!ctrl.signal.aborted) setCargando(false) })
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, v, ...deps])
  return { data, error, cargando, recargar: () => setV((x) => x + 1), setData }
}

export function mensajeDe(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Ocurrió un error inesperado.'
}

export function colorPuntaje(p: number | null | undefined): string {
  if (p == null) return 'var(--text-muted)'
  return p >= 80 ? 'var(--success)' : p >= 70 ? 'var(--primary)' : p >= 60 ? 'var(--warning)' : 'var(--danger)'
}

/** Lista de conceptos escrita separada por comas → lista limpia y sin repetidos. */
export function parsearConceptos(texto: string): string[] {
  return [...new Set(texto.split(',').map((c) => c.trim().toLowerCase()).filter(Boolean))]
}
