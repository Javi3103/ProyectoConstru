import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { rutaInicio, useAuth } from './auth/AuthContext'
import { Shell } from './components/Shell'
import { Cargando } from './components/ui'
import type { Rol } from './types'
import Login from './pages/public/Login'
import CambiarPassword from './pages/public/CambiarPassword'

const Registro = lazy(() => import('./pages/public/Registro'))
const Verificar = lazy(() => import('./pages/public/Verificar'))
const Activar = lazy(() => import('./pages/public/Activar'))
const Practicar = lazy(() => import('./pages/postulante/Practicar'))
const Progreso = lazy(() => import('./pages/postulante/Progreso'))
const Historial = lazy(() => import('./pages/postulante/Historial'))
const Reporte = lazy(() => import('./pages/postulante/Reporte'))
const Propuestas = lazy(() => import('./pages/reclutador/Propuestas'))
const Resumen = lazy(() => import('./pages/admin/Resumen'))
const Usuarios = lazy(() => import('./pages/admin/Usuarios'))
const Banco = lazy(() => import('./pages/admin/Banco'))
const Moderacion = lazy(() => import('./pages/admin/Moderacion'))
const Muletillas = lazy(() => import('./pages/admin/Muletillas'))

/** Exige sesión; con contraseña temporal (RF-19) solo deja cambiarla. */
function ConSesion() {
  const { usuario } = useAuth()
  const loc = useLocation()
  if (!usuario) return <Navigate to="/login" replace state={{ desde: loc.pathname }} />
  if (usuario.debeCambiarPassword) {
    return loc.pathname === '/cambiar-password' ? <CambiarPassword /> : <Navigate to="/cambiar-password" replace />
  }
  return <Shell />
}

/** Defensa en el cliente: el backend vuelve a validar el rol en cada petición. */
function SoloRol({ rol }: { rol: Rol }) {
  const { usuario } = useAuth()
  return usuario?.rol === rol ? <Outlet /> : <Navigate to={rutaInicio(usuario)} replace />
}

function Inicio() {
  const { usuario } = useAuth()
  return <Navigate to={rutaInicio(usuario)} replace />
}

export default function App() {
  return (
    <Suspense fallback={<div className="p-8"><Cargando /></div>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/verificar" element={<Verificar />} />
        <Route path="/activar" element={<Activar />} />

        <Route element={<ConSesion />}>
          <Route path="/cambiar-password" element={<CambiarPassword />} />
          <Route element={<SoloRol rol="POSTULANTE" />}>
            <Route path="/practicar" element={<Practicar />} />
            <Route path="/progreso" element={<Progreso />} />
            <Route path="/historial" element={<Historial />} />
            <Route path="/practicas/:id" element={<Reporte />} />
          </Route>
          <Route element={<SoloRol rol="RECLUTADOR" />}>
            <Route path="/propuestas" element={<Propuestas />} />
          </Route>
          <Route element={<SoloRol rol="ADMINISTRADOR" />}>
            <Route path="/admin" element={<Resumen />} />
            <Route path="/admin/usuarios" element={<Usuarios />} />
            <Route path="/admin/banco" element={<Banco />} />
            <Route path="/admin/propuestas" element={<Moderacion />} />
            <Route path="/admin/muletillas" element={<Muletillas />} />
          </Route>
        </Route>
        <Route path="*" element={<Inicio />} />
      </Routes>
    </Suspense>
  )
}
