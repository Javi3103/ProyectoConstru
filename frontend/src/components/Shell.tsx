import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { observarTablas } from '../lib/etiquetasTabla'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { etiquetaRol, iniciales } from '../lib/format'
import { BarChart3, BookOpen, CircleHelp, TriangleAlert, ClipboardCheck, FileText, Inbox, KeyRound, LayoutDashboard, LogOut, Menu, Mic, PenLine, Quote, Users, type LucideIcon } from 'lucide-react'
import { cx } from './ui'
import type { Rol } from '../types'

interface Item { a: string; texto: string; icono: LucideIcon; exacto?: boolean }

/** Menús tal como aparecen en el prototipo, más Muletillas para el administrador (backend RF de catálogo). */
const MENU: Record<Rol, { titulo: string; items: Item[] }> = {
  POSTULANTE: {
    titulo: 'Principal',
    items: [
      { a: '/postulante', texto: 'Inicio', icono: LayoutDashboard, exacto: true },
      { a: '/simulador', texto: 'Simulador', icono: Mic },
      { a: '/historial', texto: 'Historial y Progreso', icono: BarChart3 },
      { a: '/reporte', texto: 'Último Reporte', icono: FileText },
      { a: '/ayuda', texto: 'Ayuda', icono: CircleHelp },
    ],
  },
  RECLUTADOR: {
    titulo: 'Reclutador',
    items: [
      { a: '/reclutador', texto: 'Inicio', icono: LayoutDashboard, exacto: true },
      { a: '/reclutador/proponer', texto: 'Proponer Pregunta', icono: PenLine },
      { a: '/reclutador/propuestas', texto: 'Mis Propuestas', icono: ClipboardCheck },
      { a: '/reclutador/ayuda', texto: 'Ayuda', icono: CircleHelp },
    ],
  },
  ADMINISTRADOR: {
    titulo: 'Administración',
    items: [
      { a: '/admin', texto: 'Resumen', icono: LayoutDashboard, exacto: true },
      { a: '/admin/preguntas', texto: 'Banco de Preguntas', icono: BookOpen },
      { a: '/admin/cuentas', texto: 'Gestión de Cuentas', icono: Users },
      { a: '/admin/solicitudes', texto: 'Solicitudes Pendientes', icono: Inbox },
      { a: '/admin/muletillas', texto: 'Muletillas', icono: Quote },
    ],
  },
}

const AVATAR: Record<Rol, React.CSSProperties> = {
  POSTULANTE: {},
  RECLUTADOR: { background: 'var(--petroleo)' },
  ADMINISTRADOR: { background: 'var(--resaltador)', color: 'var(--tinta)' },
}

export function Marca({ centrada = false, grande = false }: { centrada?: boolean; grande?: boolean }) {
  return (
    <span className="brand" style={{ justifyContent: centrada ? 'center' : undefined, fontSize: grande ? '1.25rem' : undefined }}>
      <svg viewBox="0 0 32 32" className="brand-logo" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#1B2A41" stroke="#ffffff22" />
        <circle cx="16" cy="16" r="8" fill="none" stroke="#0E7C7B" strokeWidth="3" />
        <circle cx="16" cy="16" r="3" fill="#F2C14E" />
      </svg>
      <span>InterviewAI</span>
    </span>
  )
}

/** Si una pantalla falla al renderizar, muestra el error sin tumbar el menú. */
class LimiteErrores extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="status-card" role="alert">
        <div className="status-icon-circle status-icon-danger" aria-hidden><TriangleAlert size={26} /></div>
        <h1 style={{ fontSize: '1.3rem', marginBottom: '0.5rem' }}>Esta pantalla no se pudo mostrar</h1>
        <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>La respuesta del servidor no tenía el formato esperado. Recarga la página o inténtalo más tarde.</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>Recargar</button>
      </div>
    )
  }
}

export function Shell() {
  const { usuario, salir } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const loc = useLocation()
  const principal = useRef<HTMLElement>(null)
  useEffect(() => setAbierto(false), [loc.pathname])
  useEffect(() => (principal.current ? observarTablas(principal.current) : undefined), [usuario])
  if (!usuario) return null
  const menu = MENU[usuario.rol]

  return (
    <div className="app-layout">
      <header className="mobile-bar">
        <Link to="/"><Marca /></Link>
        <button className="btn btn-outline btn-sm" onClick={() => setAbierto(true)} aria-expanded={abierto} aria-controls="barra-lateral"><Menu size={18} aria-hidden /> Menú</button>
      </header>
      <div className={cx('sidebar-backdrop', abierto && 'open')} onClick={() => setAbierto(false)} aria-hidden />

      <aside id="barra-lateral" className={cx('sidebar', abierto && 'open')}>
        <div className="sidebar-header"><Link to="/"><Marca /></Link></div>
        <nav className="sidebar-nav" aria-label="Principal">
          <div className="sidebar-title">{menu.titulo}</div>
          {menu.items.map((it) => (
            <NavLink key={it.a} to={it.a} end={it.exacto} className={({ isActive }) => cx('sidebar-link', isActive && 'active')}>
              <it.icono size={19} aria-hidden /> {it.texto}
            </NavLink>
          ))}
          <div style={{ flex: 1 }} />
          <NavLink to="/cambiar-password" className={({ isActive }) => cx('sidebar-link', isActive && 'active')}>
            <KeyRound size={19} aria-hidden /> Cambiar contraseña
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="user-avatar" style={AVATAR[usuario.rol]}>{iniciales(usuario.nombres, usuario.apellidos)}</div>
            <div className="user-meta">
              <div className="user-name">{usuario.nombres} {usuario.apellidos}</div>
              <div className="user-role">{etiquetaRol(usuario.rol)}{usuario.empresa ? ` · ${usuario.empresa}` : ''}</div>
            </div>
          </div>
          <button className="sidebar-logout" onClick={() => salir()} title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut size={18} aria-hidden /></button>
        </div>
      </aside>

      <main className="main-wrapper" id="contenido" ref={principal}>
        <LimiteErrores key={loc.pathname}><Outlet /></LimiteErrores>
      </main>
    </div>
  )
}

/** Pantallas de acceso: panel en tinta con la idea del producto y el formulario a la derecha. */
export function MarcoAuth({ children, pie = { a: '/', texto: '← Volver al inicio' }, fondo, fraseArriba = false }:
  { children: ReactNode; pie?: { a: string; texto: string } | null; fondo?: string; fraseArriba?: boolean }) {
  if (fondo) {
    // Variante tarjeta: imagen a la izquierda y formulario a la derecha dentro de una sola tarjeta centrada.
    return (
      <div className="acceso-tarjeta-fondo">
        <div className="acceso-tarjeta">
          <aside className={cx('acceso-tarjeta-imagen', fraseArriba && 'frase-arriba')} style={{ backgroundImage: `url(${fondo})` }}>
            <Link to="/"><Marca /></Link>
            <div className="acceso-tarjeta-frase">
              <p>Ensaya la respuesta antes de que te hagan la pregunta.</p>
              <span>Construcción y Evolución del Software · Grupo 5 · ESPE</span>
            </div>
          </aside>
          <main className="acceso-tarjeta-form">
            {children}
          </main>
        </div>
        {pie && <div className="acceso-volver acceso-tarjeta-volver"><Link to={pie.a}>{pie.texto}</Link></div>}
      </div>
    )
  }
  return (
    <div className="acceso">
      <aside className="acceso-panel">
        <Link to="/"><Marca /></Link>
        <div className="acceso-frase">
          <p>Ensaya la respuesta antes de que te hagan la pregunta.</p>
        </div>
        <p className="acceso-pie">Construcción y Evolución del Software · Grupo 5 · ESPE</p>
        <svg aria-hidden viewBox="0 0 200 200" className="acceso-ondas">
          <circle cx="100" cy="100" r="90" fill="none" stroke="#0E7C7B" strokeWidth="6" />
          <circle cx="100" cy="100" r="60" fill="none" stroke="#0E7C7B" strokeWidth="4" />
          <circle cx="100" cy="100" r="18" fill="#F2C14E" />
        </svg>
      </aside>
      <main className="acceso-main">
        <div style={{ width: '100%', maxWidth: 420 }}>
          <div className="acceso-marca-movil"><Link to="/"><Marca /></Link></div>
          {children}
          {pie && <div className="acceso-volver"><Link to={pie.a}>{pie.texto}</Link></div>}
        </div>
      </main>
    </div>
  )
}

export function CabeceraAuth({ titulo, descripcion, etiqueta }: { titulo: string; descripcion?: ReactNode; etiqueta?: string }) {
  return (
    <div className="auth-header">
      {etiqueta && <div className="badge badge-blue" style={{ marginBottom: '0.75rem' }}>{etiqueta}</div>}
      <h1>{titulo}</h1>
      {descripcion && <p>{descripcion}</p>}
    </div>
  )
}
