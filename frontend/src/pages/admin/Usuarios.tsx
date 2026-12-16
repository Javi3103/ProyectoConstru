import { useEffect, useState, type FormEvent } from 'react'
import { UserPlus } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { api } from '../../lib/api'
import { etiquetaRol, fmtFecha } from '../../lib/format'
import { Aviso, Boton, Campo, Cargando, Dialogo, Encabezado, Estado, Paginacion, Selector, Vacio, cx, mensajeDe, useApi } from '../../components/ui'
import type { Page, UsuarioInfo } from '../../types'

function Invitar({ onListo, onCancelar }: { onListo: (msg: string) => void; onCancelar: () => void }) {
  const [rol, setRol] = useState<'RECLUTADOR' | 'ADMINISTRADOR'>('RECLUTADOR')
  const [f, setF] = useState({ nombres: '', apellidos: '', correo: '', empresa: '', telefono: '' })
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!f.nombres.trim() || !f.apellidos.trim() || !f.correo.trim() || (rol === 'RECLUTADOR' && !f.empresa.trim())) {
      return setError('Completa todos los campos obligatorios.')
    }
    setCargando(true); setError(null)
    try {
      const body = rol === 'RECLUTADOR'
        ? { nombres: f.nombres, apellidos: f.apellidos, correo: f.correo, empresa: f.empresa, telefono: f.telefono || null }
        : { nombres: f.nombres, apellidos: f.apellidos, correo: f.correo }
      await api(rol === 'RECLUTADOR' ? '/api/admin/reclutadores' : '/api/admin/administradores', { body })
      onListo(`Invitación enviada a ${f.correo}. El enlace vence en 48 horas.`)
    } catch (err) {
      setError(mensajeDe(err))
    } finally {
      setCargando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Rol</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['RECLUTADOR', 'ADMINISTRADOR'] as const).map((r) => (
            <label key={r} className={cx('flex min-h-11 cursor-pointer items-center justify-center rounded-lg border-2 font-semibold', rol === r ? 'border-petroleo bg-petroleo-claro' : 'border-linea')}>
              <input type="radio" name="rol" className="sr-only" checked={rol === r} onChange={() => setRol(r)} />
              {etiquetaRol(r)}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <Aviso>{error}</Aviso>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombres" value={f.nombres} onChange={set('nombres')} />
        <Campo etiqueta="Apellidos" value={f.apellidos} onChange={set('apellidos')} />
      </div>
      <Campo etiqueta="Correo" type="email" value={f.correo} onChange={set('correo')} />
      {rol === 'RECLUTADOR' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Empresa" value={f.empresa} onChange={set('empresa')} />
          <Campo etiqueta="Teléfono (opcional)" type="tel" maxLength={15} value={f.telefono} onChange={set('telefono')} />
        </div>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Boton type="button" variante="fantasma" onClick={onCancelar}>Cancelar</Boton>
        <Boton type="submit" cargando={cargando}>Enviar invitación</Boton>
      </div>
    </form>
  )
}

export default function Usuarios() {
  const { usuario: yo } = useAuth()
  const [filtros, setFiltros] = useState({ rol: '', estado: '', q: '' })
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const lista = useApi<Page<UsuarioInfo>>('/api/admin/usuarios', { query: { ...filtros, page, size: 10 } }, [filtros.rol, filtros.estado, filtros.q, page])
  const [invitar, setInvitar] = useState(false)
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { setFiltros((f) => ({ ...f, q })); setPage(0) }, 400)
    return () => clearTimeout(t)
  }, [q])

  async function accion(u: UsuarioInfo, tipo: 'deshabilitar' | 'reactivar' | 'reenviar-invitacion') {
    if (tipo === 'deshabilitar' && !confirm(`¿Deshabilitar la cuenta de ${u.nombres} ${u.apellidos}? No podrá iniciar sesión hasta que la reactives.`)) return
    setOcupado(u.id); setAviso(null)
    try {
      const r = await api<{ mensaje?: string }>(`/api/admin/usuarios/${u.id}/${tipo}`, { method: 'POST' })
      setAviso({ tipo: 'exito', texto: r?.mensaje ?? (tipo === 'deshabilitar' ? 'Cuenta deshabilitada.' : 'Cuenta reactivada.') })
      lista.recargar()
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeDe(e) })
    } finally {
      setOcupado(null)
    }
  }

  return (
    <>
      <Encabezado
        titulo="Usuarios"
        descripcion="Invita reclutadores y administradores, y deshabilita o reactiva cuentas."
        acciones={<Boton onClick={() => setInvitar(true)}><UserPlus className="size-4" aria-hidden /> Invitar</Boton>}
      />
      {aviso && <div className="mb-4"><Aviso tipo={aviso.tipo} onCerrar={() => setAviso(null)}>{aviso.texto}</Aviso></div>}

      <div className="mb-5 grid gap-3 rounded-xl border border-linea bg-superficie p-4 sm:grid-cols-3">
        <Campo etiqueta="Buscar" type="search" placeholder="Nombre o correo" value={q} onChange={(e) => setQ(e.target.value)} />
        <Selector etiqueta="Rol" value={filtros.rol} onChange={(e) => { setFiltros({ ...filtros, rol: e.target.value }); setPage(0) }}>
          <option value="">Todos</option>
          <option value="POSTULANTE">Postulantes</option>
          <option value="RECLUTADOR">Reclutadores</option>
          <option value="ADMINISTRADOR">Administradores</option>
        </Selector>
        <Selector etiqueta="Estado" value={filtros.estado} onChange={(e) => { setFiltros({ ...filtros, estado: e.target.value }); setPage(0) }}>
          <option value="">Todos</option>
          <option value="activa">Activa</option>
          <option value="pendiente_verificacion">Sin verificar</option>
          <option value="bloqueada">Bloqueada</option>
          <option value="deshabilitada">Deshabilitada</option>
        </Selector>
      </div>

      {lista.cargando && !lista.data ? <Cargando /> : lista.error ? <Aviso>{lista.error}</Aviso> : lista.data && (
        lista.data.content.length === 0 ? <Vacio titulo="No hay usuarios con estos filtros" /> : (
          <>
            <div className="overflow-x-auto rounded-xl border border-linea bg-superficie">
              <table className={cx('w-full min-w-[720px] text-left text-[15px]', lista.cargando && 'opacity-60')}>
                <thead className="border-b border-linea text-sm text-suave">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Usuario</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Rol</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Último acceso</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linea">
                  {lista.data.content.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{u.nombres} {u.apellidos}</p>
                        <p className="text-sm text-suave">{u.correo}{u.empresa ? ` · ${u.empresa}` : ''}</p>
                      </td>
                      <td className="px-4 py-3">{etiquetaRol(u.rol)}</td>
                      <td className="px-4 py-3"><Estado estado={u.estado} /></td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-suave">{fmtFecha(u.ultimoAcceso)}</td>
                      <td className="px-4 py-3 text-right">
                        {u.id !== yo?.id && (
                          <div className="flex justify-end gap-2">
                            {u.estado === 'pendiente_verificacion' && u.rol !== 'POSTULANTE' && (
                              <Boton variante="secundario" cargando={ocupado === u.id} onClick={() => accion(u, 'reenviar-invitacion')}>Reenviar invitación</Boton>
                            )}
                            {u.estado === 'deshabilitada'
                              ? <Boton variante="secundario" cargando={ocupado === u.id} onClick={() => accion(u, 'reactivar')}>Reactivar</Boton>
                              : <Boton variante="fantasma" className="text-peligro" cargando={ocupado === u.id} onClick={() => accion(u, 'deshabilitar')}>Deshabilitar</Boton>}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacion page={lista.data.page} totalPages={lista.data.totalPages} onPage={setPage} />
          </>
        )
      )}

      <Dialogo abierto={invitar} titulo="Invitar usuario" onCerrar={() => setInvitar(false)}>
        <Invitar
          onCancelar={() => setInvitar(false)}
          onListo={(m) => { setInvitar(false); setAviso({ tipo: 'exito', texto: m }); lista.recargar() }}
        />
      </Dialogo>
    </>
  )
}
