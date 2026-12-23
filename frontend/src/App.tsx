import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { Shell } from './components/Shell'
import { Cargando } from './components/ui'
import type { Rol } from './types'
import Login from './pages/public/Login'
import CambiarPassword from './pages/public/CambiarPassword'
import AccesoDenegado from './pages/public/AccesoDenegado'

const Inicio = lazy(() => import('./pages/public/Inicio'))
const Registro = lazy(() => import('./pages/public/Registro'))
const RevisaCorreo = lazy(() => import('./pages/public/RevisaCorreo'))
const Verificar = lazy(() => import('./pages/public/Verificar'))
const Activar = lazy(() => import('./pages/public/Activar'))
const RecuperarPassword = lazy(() => import('./pages/public/RecuperarPassword'))
const RestablecerPassword = lazy(() => import('./pages/public/RestablecerPassword'))
const PanelPostulante = lazy(() => import('./pages/postulante/Panel'))
const Simulador = lazy(() => import('./pages/postulante/Simulador'))
const Historial = lazy(() => import('./pages/postulante/Historial'))
const Reporte = lazy(() => import('./pages/postulante/Reporte'))
const UltimoReporte = lazy(() => import('./pages/postulante/UltimoReporte'))
const Ayuda = lazy(() => import('./pages/postulante/Ayuda'))
const PanelReclutador = lazy(() => import('./pages/reclutador/Panel'))
const Proponer = lazy(() => import('./pages/reclutador/Proponer'))
const MisPropuestas = lazy(() => import('./pages/reclutador/MisPropuestas'))
const AyudaReclutador = lazy(() => import('./pages/reclutador/Ayuda'))
const PanelAdmin = lazy(() => import('./pages/admin/Panel'))
const Preguntas = lazy(() => import('./pages/admin/Preguntas'))
const Cuentas = lazy(() => import('./pages/admin/Cuentas'))
const Solicitudes = lazy(() => import('./pages/admin/Solicitudes'))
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

/** RBAC en el cliente (el backend vuelve a validar el rol en cada petición). */
function SoloRol({ rol }: { rol: Rol }) {
  const { usuario } = useAuth()
  return usuario?.rol === rol ? <Outlet /> : <AccesoDenegado requerido={rol} />
}

export default function App() {
  return (
    <Suspense fallback={<div style={{ padding: '2rem' }}><Cargando /></div>}>
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/revisa-correo" element={<RevisaCorreo />} />
        <Route path="/verificar" element={<Verificar />} />
        <Route path="/activar" element={<Activar />} />
        <Route path="/recuperar-password" element={<RecuperarPassword />} />
        <Route path="/restablecer-password" element={<RestablecerPassword />} />

        <Route element={<ConSesion />}>
          <Route path="/cambiar-password" element={<CambiarPassword />} />
          <Route element={<SoloRol rol="POSTULANTE" />}>
            <Route path="/postulante" element={<PanelPostulante />} />
            <Route path="/simulador" element={<Simulador />} />
            <Route path="/historial" element={<Historial />} />
            <Route path="/reporte" element={<UltimoReporte />} />
            <Route path="/ayuda" element={<Ayuda />} />
            <Route path="/practicas/:id" element={<Reporte />} />
          </Route>
          <Route element={<SoloRol rol="RECLUTADOR" />}>
            <Route path="/reclutador" element={<PanelReclutador />} />
            <Route path="/reclutador/proponer" element={<Proponer />} />
            <Route path="/reclutador/propuestas/:id/editar" element={<Proponer />} />
            <Route path="/reclutador/propuestas" element={<MisPropuestas />} />
            <Route path="/reclutador/ayuda" element={<AyudaReclutador />} />
          </Route>
          <Route element={<SoloRol rol="ADMINISTRADOR" />}>
            <Route path="/admin" element={<PanelAdmin />} />
            <Route path="/admin/preguntas" element={<Preguntas />} />
            <Route path="/admin/cuentas" element={<Cuentas />} />
            <Route path="/admin/solicitudes" element={<Solicitudes />} />
            <Route path="/admin/muletillas" element={<Muletillas />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
