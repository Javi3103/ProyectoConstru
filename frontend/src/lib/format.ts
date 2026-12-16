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
  pendiente_verificacion: 'Sin verificar',
  activa: 'Activa',
  bloqueada: 'Bloqueada',
  deshabilitada: 'Deshabilitada',
  desactivada: 'Desactivada',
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
