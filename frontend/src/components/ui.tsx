import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react'
import { etiquetaEstado } from '../lib/format'
import { ApiError, api, type ApiOptions } from '../lib/api'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma'
const VARIANTES: Record<Variante, string> = {
  primario: 'bg-petroleo text-white hover:bg-petroleo-oscuro disabled:bg-petroleo/50',
  secundario: 'bg-superficie text-tinta border border-linea hover:border-tinta/40 disabled:text-suave',
  peligro: 'bg-peligro text-white hover:bg-peligro/90 disabled:bg-peligro/50',
  fantasma: 'text-tinta hover:bg-tinta/5 disabled:text-suave',
}

export function Boton({ variante = 'primario', cargando, children, className, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; cargando?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={cx('inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-[15px] font-semibold transition-colors duration-150 disabled:cursor-not-allowed', VARIANTES[variante], className)}
    >
      {cargando && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

interface CampoBase { etiqueta: string; ayuda?: ReactNode; error?: string }

export function Campo({ etiqueta, ayuda, error, className, ...rest }: CampoBase & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{etiqueta}</label>
      <input
        id={id}
        {...rest}
        aria-invalid={!!error || undefined}
        aria-describedby={error || ayuda ? `${id}-d` : undefined}
        className={cx('min-h-11 w-full rounded-lg border bg-superficie px-3 text-[15px] placeholder:text-suave/70', error ? 'border-peligro' : 'border-linea focus:border-petroleo')}
      />
      {(error || ayuda) && <p id={`${id}-d`} className={cx('mt-1 text-sm', error ? 'text-peligro' : 'text-suave')}>{error ?? ayuda}</p>}
    </div>
  )
}

export function AreaTexto({ etiqueta, ayuda, error, className, ...rest }: CampoBase & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{etiqueta}</label>
      <textarea
        id={id}
        rows={3}
        {...rest}
        aria-invalid={!!error || undefined}
        aria-describedby={error || ayuda ? `${id}-d` : undefined}
        className={cx('w-full rounded-lg border bg-superficie px-3 py-2.5 text-[15px]', error ? 'border-peligro' : 'border-linea focus:border-petroleo')}
      />
      {(error || ayuda) && <p id={`${id}-d`} className={cx('mt-1 text-sm', error ? 'text-peligro' : 'text-suave')}>{error ?? ayuda}</p>}
    </div>
  )
}

export function Selector({ etiqueta, ayuda, error, className, children, ...rest }: CampoBase & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{etiqueta}</label>
      <select id={id} {...rest} className={cx('min-h-11 w-full rounded-lg border bg-superficie px-3 text-[15px]', error ? 'border-peligro' : 'border-linea focus:border-petroleo')}>
        {children}
      </select>
      {(error || ayuda) && <p className={cx('mt-1 text-sm', error ? 'text-peligro' : 'text-suave')}>{error ?? ayuda}</p>}
    </div>
  )
}

export function Aviso({ tipo = 'error', children, onCerrar }: { tipo?: 'error' | 'exito' | 'info'; children: ReactNode; onCerrar?: () => void }) {
  const estilos = { error: 'bg-peligro-claro text-peligro border-peligro/30', exito: 'bg-exito-claro text-exito border-exito/30', info: 'bg-petroleo-claro text-petroleo-oscuro border-petroleo/30' }[tipo]
  const Icono = tipo === 'exito' ? CheckCircle2 : AlertCircle
  return (
    <div role={tipo === 'error' ? 'alert' : 'status'} className={cx('flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[15px]', estilos)}>
      <Icono className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex-1">{children}</div>
      {onCerrar && (
        <button onClick={onCerrar} aria-label="Cerrar aviso" className="-m-1 rounded p-1 hover:bg-black/5"><X className="size-4" /></button>
      )}
    </div>
  )
}

const ESTADO_COLOR: Record<string, string> = {
  analizada: 'bg-exito-claro text-exito', activa: 'bg-exito-claro text-exito', aprobada: 'bg-exito-claro text-exito',
  pendiente_analisis: 'bg-resaltador-claro text-[#7a5b10]', en_revision: 'bg-resaltador-claro text-[#7a5b10]', pendiente_verificacion: 'bg-resaltador-claro text-[#7a5b10]', grabando: 'bg-resaltador-claro text-[#7a5b10]',
  fallida: 'bg-peligro-claro text-peligro', rechazada: 'bg-peligro-claro text-peligro', deshabilitada: 'bg-peligro-claro text-peligro', bloqueada: 'bg-peligro-claro text-peligro',
  desactivada: 'bg-tinta/8 text-suave',
}
export function Estado({ estado }: { estado: string }) {
  return <span className={cx('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold', ESTADO_COLOR[estado] ?? 'bg-tinta/8 text-suave')}>{etiquetaEstado(estado)}</span>
}

export function Tarjeta({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-xl border border-linea bg-superficie p-5 sm:p-6', className)}>{children}</section>
}

export function Encabezado({ titulo, descripcion, acciones }: { titulo: string; descripcion?: ReactNode; acciones?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-[28px] font-bold sm:text-[32px]">{titulo}</h1>
        {descripcion && <p className="mt-1.5 text-suave">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </header>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-10 text-suave">
      <Loader2 className="size-5 animate-spin" aria-hidden /> {texto}
    </div>
  )
}

export function Vacio({ titulo, children, accion }: { titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-linea bg-superficie/60 px-6 py-10 text-center">
      <p className="font-titulo text-lg font-semibold">{titulo}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-suave">{children}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  )
}

export function Paginacion({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null
  return (
    <nav aria-label="Paginación" className="mt-4 flex items-center justify-between gap-3">
      <Boton variante="secundario" disabled={page === 0} onClick={() => onPage(page - 1)}>Anterior</Boton>
      <span className="num text-sm text-suave">Página {page + 1} de {totalPages}</span>
      <Boton variante="secundario" disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)}>Siguiente</Boton>
    </nav>
  )
}

export function Dialogo({ abierto, titulo, onCerrar, children }: { abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])
  return (
    <dialog
      ref={ref}
      onClose={onCerrar}
      aria-labelledby="dlg-titulo"
      className="m-auto w-[min(640px,calc(100vw-2rem))] rounded-xl border border-linea bg-superficie p-0 text-tinta backdrop:bg-tinta/50"
    >
      {abierto && (
        <div className="max-h-[85vh] overflow-y-auto p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id="dlg-titulo" className="text-xl font-bold">{titulo}</h2>
            <button onClick={onCerrar} aria-label="Cerrar" className="-m-1 rounded-lg p-2 hover:bg-tinta/5"><X className="size-5" /></button>
          </div>
          {children}
        </div>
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
    if (!path) return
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

export function Metrica({ etiqueta, valor, detalle }: { etiqueta: string; valor: ReactNode; detalle?: ReactNode }) {
  return (
    <div className="rounded-xl border border-linea bg-superficie p-4">
      <p className="text-sm text-suave">{etiqueta}</p>
      <p className="num mt-1 font-titulo text-[28px] font-bold leading-none">{valor}</p>
      {detalle && <p className="mt-1.5 text-sm text-suave">{detalle}</p>}
    </div>
  )
}
