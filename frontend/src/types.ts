import type { Rol } from './lib/jwt'
export type { Rol }

export interface Page<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

// ms-auth
export interface UsuarioInfo {
  id: string
  correo: string
  nombres: string
  apellidos: string
  empresa: string | null
  rol: Rol
  estado: string
  debeCambiarPassword: boolean
  fechaCreacion: string
  ultimoAcceso: string | null
}
export interface LoginResponse {
  token: string
  tipo: string
  expiraEnSegundos: number
  usuario: UsuarioInfo
}
export interface Mensaje { mensaje: string }
export interface InvitacionInfo { nombres: string; apellidos: string; correo: string; empresa: string | null; rol: Rol }
export interface ResumenCuentas { reclutadoresActivos: number; invitacionesPendientes: number; cuentasDeshabilitadas: number }

// ms-banco
export interface Tipo { id: string; nombre: string; descripcion: string }
export type Nivel = 'basico' | 'intermedio' | 'avanzado'
export interface Pregunta {
  id: string
  tipo: Tipo
  enunciado: string
  nivel: Nivel
  tiempoMinSeg: number
  tiempoMaxSeg: number
  estado: 'activa' | 'desactivada'
  fechaCreacion: string
  conceptos: string[]
}
export interface Propuesta {
  id: string
  tipo: Tipo
  enunciado: string
  nivel: Nivel
  conceptos: string[]
  justificacion: string
  estado: 'en_revision' | 'aprobada' | 'rechazada'
  notaRevision: string | null
  idReclutador: string
  idRevisor: string | null
  idPregunta: string | null
  fechaEnvio: string
  fechaRevision: string | null
}
export interface EstadisticasBanco {
  preguntasActivasPorTipo: { tipo: string; cantidad: number }[]
  propuestasEnRevision: number
  propuestasAprobadas: number
  propuestasRechazadas: number
}

// ms-practica
export type EstadoPractica = 'grabando' | 'pendiente_analisis' | 'analizada' | 'fallida'
export interface Practica {
  id_practica: string
  estado: EstadoPractica
  id_tipo: string
  tipo_nombre: string
  id_pregunta: string
  enunciado_pregunta: string
  fecha_inicio: string
  duracion_seg: number | null
  nerviosismo_antes: number | null
  nerviosismo_despues: number | null
  puntaje_general: number | null
  palabras_por_min: number | null
  muletillas_por_min: number | null
  cobertura_conceptos: number | null
  fecha_analisis: string | null
  mensaje: string | null
}
export interface PracticaIniciada extends Practica {
  nivel: Nivel
  tiempo_recomendado: { min_seg: number; max_seg: number }
  limites_grabacion: { min_seg: number; max_seg: number }
  analisis_restantes_hoy: number
}
export interface PuntoProgreso {
  id_practica: string
  fecha: string
  tipo_nombre: string
  puntaje_general: number
  muletillas_por_min: number
  palabras_por_min: number
  nerviosismo_antes: number | null
  nerviosismo_despues: number | null
}
export interface Progreso {
  tipo: string | null
  total_practicas: number
  serie: PuntoProgreso[]
  mejora: { puntaje_pct: number | null; reduccion_muletillas_pct: number | null; ritmo_en_rango_ultimas_3: boolean | null } | null
  mensaje: string | null
}
export interface EstadisticasPracticas {
  total_practicas: number
  por_estado: Record<string, number>
  por_tipo: { tipo: string; practicas: number; puntaje_promedio: number | null }[]
  analisis_hoy: number
  postulantes_con_practicas: number
}

// ms-analisis
export interface Resultado {
  transcripcion: string
  segmentos: { texto: string; muletilla: boolean }[]
  duracion_seg: number
  tiempo_min_seg: number
  tiempo_max_seg: number
  total_palabras: number
  total_muletillas: number
  muletillas_por_min: number
  palabras_por_min: number
  cobertura_conceptos: number
  conceptos_encontrados: string[]
  conceptos_faltantes: string[]
  nota_fluidez: number
  nota_ritmo: number
  nota_contenido: number
  nota_duracion: number
  puntaje_general: number
  pesos: Record<string, number>
  muletillas: { muletilla: string; cantidad: number }[]
  recomendaciones: { criterio: string; texto: string }[]
  fecha_analisis: string
}
export interface Reporte { practica: Practica; resultado: Resultado }
export interface Muletilla { id_muletilla: string; palabra: string; activa: boolean }
