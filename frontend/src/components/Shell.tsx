import { Component, useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, BookOpen, ClipboardCheck, History, KeyRound, LayoutDashboard, LogOut, Menu, Mic, Quote, Send, Users, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { etiquetaRol } from '../lib/format'
import { cx } from './ui'
import type { Rol } from '../types'

interface Item { a: string; texto: string; icono: typeof Mic }

const MENU: Record<Rol, Item[]> = {
  POSTULANTE: [
    { a: '/practicar', texto: 'Practicar', icono: Mic },
    { a: '/progreso', texto: 'Mi progreso', icono: BarChart3 },
    { a: '/historial', texto: 'Historial', icono: History },
  ],
  RECLUTADOR: [
    { a: '/propuestas', texto: 'Mis propuestas', icono: Send },
  ],
  ADMINISTRADOR: [
    { a: '/admin', texto: 'Resumen', icono: LayoutDashboard },
    { a: '/admin/usuarios', texto: 'Usuarios', icono: Users },
    { a: '/admin/banco', texto: 'Banco de preguntas', icono: BookOpen },
    { a: '/admin/propuestas', texto: 'Moderación', icono: ClipboardCheck },
    { a: '/admin/muletillas', texto: 'Muletillas', icono: Quote },
  ],
}

export function Logo({ claro = false }: { claro?: boolean }) {
  return (
    <span className={cx('flex items-center gap-2 font-titulo text-lg font-bold', claro ? 'text-white' : 'text-tinta')}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" fill={claro ? '#ffffff14' : '#1B2A41'} />
        <circle cx="16" cy="16" r="8" fill="none" stroke="#0E7C7B" strokeWidth="3" />
        <circle cx="16" cy="16" r="3" fill="#F2C14E" />
      </svg>
      InterviewAI
    </span>
  )
}

function Navegacion({ items, onIr }: { items: Item[]; onIr?: () => void }) {
  return (
    <ul className="space-y-1">
      {items.map(({ a, texto, icono: Icono }) => (
        <li key={a}>
          <NavLink
            to={a}
            end={a === '/admin'}
            onClick={onIr}
            className={({ isActive }) => cx(
              'flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors',
              isActive ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/6 hover:text-white',
            )}
          >
            {({ isActive }) => (<>
              <Icono className={cx('size-5', isActive && 'text-resaltador')} aria-hidden />
              {texto}
            </>)}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

function PiePanel() {
  const { usuario, salir } = useAuth()
  if (!usuario) return null
  return (
    <div className="border-t border-white/10 pt-4">
      <p className="truncate text-sm font-semibold text-white">{usuario.nombres} {usuario.apellidos}</p>
      <p className="truncate text-[13px] text-white/60">{etiquetaRol(usuario.rol)} · {usuario.correo}</p>
      <div className="mt-3 flex flex-col gap-1">
        <NavLink to="/cambiar-password" className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-white/70 hover:bg-white/6 hover:text-white">
          <KeyRound className="size-4" aria-hidden /> Cambiar contraseña
        </NavLink>
        <button onClick={() => salir()} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-left text-sm text-white/70 hover:bg-white/6 hover:text-white">
          <LogOut className="size-4" aria-hidden /> Cerrar sesión
        </button>
      </div>
    </div>
  )
}

/** Si una pantalla falla al renderizar, muestra el error sin tumbar el menú ni el resto de la app. */
class LimiteErrores extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="rounded-xl border border-peligro/30 bg-peligro-claro p-6 text-peligro">
        <p className="font-titulo text-lg font-bold">Esta pantalla no se pudo mostrar</p>
        <p className="mt-1">La respuesta del servidor no tenía el formato esperado. Recarga la página o vuelve a intentarlo más tarde.</p>
        <button onClick={() => location.reload()} className="mt-4 min-h-11 rounded-lg bg-peligro px-4 font-semibold text-white">Recargar</button>
      </div>
    )
  }
}

export function Shell() {
  const { usuario } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const loc = useLocation()
  useEffect(() => setAbierto(false), [loc.pathname])
  const items = usuario ? MENU[usuario.rol] : []

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-superficie focus:px-3 focus:py-2">Saltar al contenido</a>

      {/* Escritorio */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-tinta px-4 py-6 lg:flex">
        <div className="px-2"><Logo claro /></div>
        <nav aria-label="Principal" className="mt-8 flex-1"><Navegacion items={items} /></nav>
        <PiePanel />
      </aside>

      {/* Móvil */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-tinta px-4 lg:hidden">
        <Logo claro />
        <button onClick={() => setAbierto(true)} aria-label="Abrir menú" aria-expanded={abierto} className="rounded-lg p-2 text-white hover:bg-white/10"><Menu className="size-6" /></button>
      </header>
      {abierto && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="absolute inset-0 bg-tinta/60" onClick={() => setAbierto(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[min(300px,85vw)] flex-col bg-tinta px-4 py-5">
            <div className="flex items-center justify-between px-2">
              <Logo claro />
              <button onClick={() => setAbierto(false)} aria-label="Cerrar menú" className="rounded-lg p-2 text-white hover:bg-white/10"><X className="size-6" /></button>
            </div>
            <nav aria-label="Principal" className="mt-6 flex-1"><Navegacion items={items} onIr={() => setAbierto(false)} /></nav>
            <PiePanel />
          </div>
        </div>
      )}

      <main id="contenido" className="min-w-0 px-4 py-6 sm:px-8 sm:py-10">
        <div className="mx-auto max-w-[1120px]"><LimiteErrores key={loc.pathname}><Outlet /></LimiteErrores></div>
      </main>
    </div>
  )
}

/** Marco de las pantallas públicas (login, registro, etc.). */
export function MarcoPublico({ titulo, descripcion, children }: { titulo: string; descripcion?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-tinta p-12 text-white lg:flex lg:flex-col">
        <Logo claro />
        <div className="my-auto max-w-md">
          <p className="font-titulo text-[40px] font-bold leading-[1.1]">
            Ensaya la respuesta antes de que te hagan la pregunta.
          </p>
          <p className="mt-5 text-lg text-white/70">
            Responde en voz alta, recibe tu puntaje y mira cuántas veces dijiste <span className="marcador text-tinta">eh</span> o <span className="marcador text-tinta">o sea</span>.
          </p>
        </div>
        <p className="text-sm text-white/50">Construcción y Evolución del Software · Grupo 5 · ESPE</p>
        <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -bottom-24 -right-24 size-[420px] opacity-20">
          <circle cx="100" cy="100" r="90" fill="none" stroke="#0E7C7B" strokeWidth="6" />
          <circle cx="100" cy="100" r="60" fill="none" stroke="#0E7C7B" strokeWidth="4" />
          <circle cx="100" cy="100" r="18" fill="#F2C14E" />
        </svg>
      </aside>
      <main className="flex min-h-dvh items-center justify-center px-5 py-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-[28px] font-bold">{titulo}</h1>
          {descripcion && <p className="mt-1.5 text-suave">{descripcion}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  )
}
