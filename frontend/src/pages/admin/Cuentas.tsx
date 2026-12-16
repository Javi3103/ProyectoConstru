import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { api } from '../../lib/api'
import { etiquetaRol, fmtCuando } from '../../lib/format'
import { Aviso, Boton, Campo, Cargando, Encabezado, Metrica, Modal, Paginacion, Vacio, cx, mensajeDe, useApi } from '../../components/ui'
import type { Page, ResumenCuentas, UsuarioInfo } from '../../types'

const TAMANO = 10
const ESTADOS = [
  { valor: '', texto: 'Todos' },
  { valor: 'activa', texto: 'Activos' },
  { valor: 'pendiente_verificacion', texto: 'Pendientes' },
  { valor: 'deshabilitada', texto: 'Suspendidos' },
]
const BADGE_ROL: Record<string, string> = { RECLUTADOR: 'badge-blue', ADMINISTRADOR: 'badge-amber', POSTULANTE: 'badge-gray' }

function EstadoCuenta({ u }: { u: UsuarioInfo }) {
  if (u.estado === 'activa') return <span className="badge badge-green">Activo</span>
  if (u.estado === 'deshabilitada') return <span className="badge badge-rose">Suspendido</span>
  if (u.estado === 'bloqueada') return <span className="badge badge-rose">Bloqueado</span>
  return <span className="badge badge-amber">{u.rol === 'POSTULANTE' ? 'Sin verificar' : 'Invitación pendiente'}</span>
}

export default function Cuentas() {
  const { usuario: yo } = useAuth()
  const resumen = useApi<ResumenCuentas>('/api/admin/resumen')
  const [f, setF] = useState({ rol: 'RECLUTADOR', estado: '', q: '' })
  const [texto, setTexto] = useState('')
  const [page, setPage] = useState(0)
  const lista = useApi<Page<UsuarioInfo>>('/api/admin/usuarios', { query: { ...f, page, size: TAMANO } }, [f.rol, f.estado, f.q, page])
  const [invitar, setInvitar] = useState(false)
  const [aviso, setAviso] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { setF((x) => ({ ...x, q: texto.trim() })); setPage(0) }, 350)
    return () => clearTimeout(t)
  }, [texto])

  async function accion(u: UsuarioInfo, tipo: 'deshabilitar' | 'reactivar' | 'reenviar-invitacion') {
    if (tipo === 'deshabilitar' && !confirm(`¿Deseas suspender el acceso de ${u.nombres} ${u.apellidos}? No podrá iniciar sesión hasta que lo reactives.`)) return
    setOcupado(u.id); setAviso(null)
    try {
      await api(`/api/admin/usuarios/${u.id}/${tipo}`, { method: 'POST' })
      setAviso({ tipo: 'success', texto: tipo === 'deshabilitar' ? `Acceso de ${u.nombres} ${u.apellidos} suspendido.` : tipo === 'reactivar' ? `Cuenta de ${u.nombres} ${u.apellidos} reactivada.` : `Enlace de invitación reenviado a ${u.correo}.` })
      lista.recargar(); resumen.recargar()
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeDe(e) })
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div style={{ maxWidth: 1050 }}>
      <Encabezado
        titulo="Gestión de Cuentas y Accesos"
        descripcion="Solo el Administrador puede crear, habilitar o revocar cuentas de reclutadores y administradores."
        acciones={<Boton onClick={() => setInvitar(true)}>+ Invitar Reclutador</Boton>}
      />
      {aviso && <Aviso tipo={aviso.tipo} onCerrar={() => setAviso(null)}>{aviso.texto}</Aviso>}

      {resumen.data && (
        <div className="metrics-row">
          <Metrica titulo="Reclutadores activos" valor={resumen.data.reclutadoresActivos} color="var(--success)" pista="Con acceso habilitado al banco" />
          <Metrica titulo="Invitaciones pendientes" valor={resumen.data.invitacionesPendientes} color="var(--warning)" pista="Esperando definición de clave" />
          <Metrica titulo="Cuentas suspendidas" valor={resumen.data.cuentasDeshabilitadas} color="var(--danger)" pista="Acceso revocado temporalmente" />
        </div>
      )}

      <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
        <div className="filter-bar">
          <div className="filter-group" style={{ flex: 1, maxWidth: 480 }}>
            <label className="sr-only" htmlFor="buscar-cuentas">Buscar</label>
            <input id="buscar-cuentas" type="search" className="form-input" placeholder="Buscar por nombre o correo..." value={texto} onChange={(e) => setTexto(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
            <label className="sr-only" htmlFor="rol">Rol</label>
            <select id="rol" className="form-select" style={{ width: 170 }} value={f.rol} onChange={(e) => { setF({ ...f, rol: e.target.value }); setPage(0) }}>
              <option value="RECLUTADOR">Reclutadores</option>
              <option value="ADMINISTRADOR">Administradores</option>
              <option value="POSTULANTE">Postulantes</option>
              <option value="">Todos los roles</option>
            </select>
          </div>
          <div className="filter-group" role="group" aria-label="Estado">
            {ESTADOS.map((e) => (
              <button key={e.valor} className={cx('btn btn-sm', f.estado === e.valor ? 'btn-dark' : 'btn-outline')} aria-pressed={f.estado === e.valor}
                onClick={() => { setF({ ...f, estado: e.valor }); setPage(0) }}>{e.texto}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="card card-flush">
        {lista.error ? <div style={{ padding: '1rem' }}><Aviso>{lista.error}</Aviso></div>
          : !lista.data ? <div style={{ padding: '0 1.5rem' }}><Cargando /></div>
          : lista.data.content.length === 0 ? <Vacio titulo="No hay cuentas con estos filtros" />
          : (
            <div style={{ opacity: lista.cargando ? 0.6 : 1 }}>
              <div className="table-container">
                <table className="clean-table">
                  <thead><tr><th>Usuario / Empresa</th><th>Correo</th><th>Rol</th><th>Fecha de alta</th><th>Último acceso</th><th>Estado</th><th className="actions-cell">Acciones de Control</th></tr></thead>
                  <tbody>
                    {lista.data.content.map((u) => (
                      <tr key={u.id}>
                        <td><strong>{u.nombres} {u.apellidos}</strong>{u.empresa && <div className="cell-sub">{u.empresa}</div>}</td>
                        <td>{u.correo}</td>
                        <td><span className={`badge ${BADGE_ROL[u.rol]}`}>{etiquetaRol(u.rol)}</span></td>
                        <td style={{ whiteSpace: 'nowrap' }}>{fmtCuando(u.fechaCreacion)}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{u.ultimoAcceso ? fmtCuando(u.ultimoAcceso) : '—'}</td>
                        <td><EstadoCuenta u={u} /></td>
                        <td className="actions-cell">
                          {u.id === yo?.id ? <span className="text-muted text-small">Tu cuenta</span> : (<>
                            {u.estado === 'pendiente_verificacion' && u.rol !== 'POSTULANTE' && (
                              <Boton variante="outline" sm cargando={ocupado === u.id} onClick={() => accion(u, 'reenviar-invitacion')}>Reenviar correo</Boton>
                            )}
                            {u.estado === 'deshabilitada'
                              ? <Boton variante="success" sm cargando={ocupado === u.id} onClick={() => accion(u, 'reactivar')}>Reactivar</Boton>
                              : <Boton variante="outline" sm cargando={ocupado === u.id} onClick={() => accion(u, 'deshabilitar')}>Suspender</Boton>}
                          </>)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paginacion page={page} size={TAMANO} total={lista.data.totalElements} onPage={setPage} nombre="cuentas registradas" />
            </div>
          )}
      </div>

      <Modal abierto={invitar} titulo="Invitar Nuevo Usuario" onCerrar={() => setInvitar(false)} ancho={500}>
        {invitar && <Invitar onCancelar={() => setInvitar(false)} onListo={(m) => { setInvitar(false); setAviso({ tipo: 'success', texto: m }); lista.recargar(); resumen.recargar() }} />}
      </Modal>
    </div>
  )
}

function Invitar({ onListo, onCancelar }: { onListo: (m: string) => void; onCancelar: () => void }) {
  const [rol, setRol] = useState<'RECLUTADOR' | 'ADMINISTRADOR'>('RECLUTADOR')
  const [f, setF] = useState({ nombres: '', apellidos: '', correo: '', empresa: '' })
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const err: Record<string, string> = {}
    if (!f.nombres.trim()) err.nombres = 'Obligatorio.'
    if (!f.apellidos.trim()) err.apellidos = 'Obligatorio.'
    if (!/^\S+@\S+\.\S+$/.test(f.correo.trim())) err.correo = 'Escribe un correo válido.'
    if (rol === 'RECLUTADOR' && !f.empresa.trim()) err.empresa = 'Indica la empresa u organización.'
    setErrores(err)
    if (Object.keys(err).length) return
    setCargando(true); setError(null)
    try {
      const base = { nombres: f.nombres.trim(), apellidos: f.apellidos.trim(), correo: f.correo.trim() }
      await api(rol === 'RECLUTADOR' ? '/api/admin/reclutadores' : '/api/admin/administradores', { body: rol === 'RECLUTADOR' ? { ...base, empresa: f.empresa.trim() } : base })
      onListo(`¡Invitación enviada con éxito a ${base.correo}! El enlace vence en 48 horas.`)
    } catch (err2) {
      setError(mensajeDe(err2))
    } finally {
      setCargando(false)
    }
  }

  return (
    <form onSubmit={enviar} noValidate>
      {error && <Aviso>{error}</Aviso>}
      <div className="form-group">
        <span className="form-label">Rol de la cuenta</span>
        <div className="filter-group" role="group" aria-label="Rol">
          {(['RECLUTADOR', 'ADMINISTRADOR'] as const).map((r) => (
            <button type="button" key={r} className={cx('btn btn-sm', rol === r ? 'btn-dark' : 'btn-outline')} aria-pressed={rol === r} onClick={() => setRol(r)}>{etiquetaRol(r)}</button>
          ))}
        </div>
      </div>
      <div className="form-row">
        <Campo etiqueta="Nombres" placeholder="Ej. Roberto" value={f.nombres} onChange={set('nombres')} error={errores.nombres} />
        <Campo etiqueta="Apellidos" placeholder="Ej. Mendoza" value={f.apellidos} onChange={set('apellidos')} error={errores.apellidos} />
      </div>
      <Campo etiqueta="Correo electrónico corporativo" type="email" placeholder="rmendoza@empresa.com" value={f.correo} onChange={set('correo')} error={errores.correo} />
      {rol === 'RECLUTADOR' && <Campo etiqueta="Empresa / Organización" placeholder="Ej. Kushki Pagos" value={f.empresa} onChange={set('empresa')} error={errores.empresa} />}
      <div className="info-box">Se enviará un enlace de invitación con un token temporal válido por 48 horas para que defina su contraseña.</div>
      <div className="modal-actions" style={{ marginTop: 0 }}>
        <Boton type="button" variante="outline" onClick={onCancelar}>Cancelar</Boton>
        <Boton type="submit" cargando={cargando}>Enviar Invitación</Boton>
      </div>
    </form>
  )
}
