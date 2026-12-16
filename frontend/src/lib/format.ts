export function fmtDuracion(seg: number | null | undefined): string {
  if (seg == null) return '—'
  const s = Math.max(0, Math.round(seg))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const fechaFmt = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' })
const fechaCorta = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short' })

export function fmtFecha(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : fechaFmt.format(d)
}

export function fmtFechaCorta(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : fechaCorta.format(d)
}

export function fmtNum(n: number | null | undefined, dec = 1): string {
  if (n == null) return '—'
  return n.toLocaleString('es-EC', { maximumFractionDigits: dec })
}

const ESTADOS: Record<string, string> = {
  grabando: 'Sin enviar',
  pendiente_analisis: 'Pendiente de análisis',
  analizada: 'Analizada',
  fallida: 'Fallida',
  pendiente_verificacion: 'Pendiente de verificación',
  activa: 'Activa',
  bloqueada: 'Bloqueada',
  deshabilitada: 'Suspendida',
  desactivada: 'Retirada',
  en_revision: 'En revisión',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  pendiente_activacion: 'Invitación pendiente',
}

export function etiquetaEstado(estado: string): string {
  return ESTADOS[estado] ?? estado
}

const NIVELES: Record<string, string> = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado' }
export const etiquetaNivel = (n: string) => NIVELES[n] ?? n

const ROLES: Record<string, string> = { POSTULANTE: 'Postulante', RECLUTADOR: 'Reclutador', ADMINISTRADOR: 'Administrador' }
export const etiquetaRol = (r: string) => ROLES[r] ?? r

/** Reloj mm:ss con ceros, como el temporizador del prototipo ("00:42"). */
export function fmtReloj(seg: number | null | undefined): string {
  if (seg == null) return '—'
  const s = Math.max(0, Math.round(seg))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

const diaHora = new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit' })
const soloFecha = new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** "Hoy, 10:45" o "22/10/2026", como en las tablas del prototipo. */
export function fmtCuando(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const hoy = new Date()
  const ayer = new Date(hoy.getTime() - 86_400_000)
  if (d.toDateString() === hoy.toDateString()) return `Hoy, ${diaHora.format(d)}`
  if (d.toDateString() === ayer.toDateString()) return `Ayer, ${diaHora.format(d)}`
  return soloFecha.format(d)
}

export function iniciales(nombres: string, apellidos: string): string {
  return `${nombres.trim()[0] ?? ''}${apellidos.trim()[0] ?? ''}`.toUpperCase()
}
