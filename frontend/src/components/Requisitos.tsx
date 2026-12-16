/** Requisitos de contraseña segura (ms-auth PasswordPolicy), con marca en vivo como en el prototipo. */
export const REQUISITOS: { texto: string; ok: (p: string) => boolean }[] = [
  { texto: 'Al menos 8 caracteres', ok: (p) => p.length >= 8 },
  { texto: 'Al menos una letra mayúscula y un número', ok: (p) => /[A-ZÁÉÍÓÚÑ]/.test(p) && /\d/.test(p) },
  { texto: 'Al menos un carácter especial (!, @, #, $, etc.)', ok: (p) => /[^\p{L}\p{N}]/u.test(p) },
]

export const passwordSegura = (p: string) => REQUISITOS.every((r) => r.ok(p))

export function Requisitos({ password }: { password: string }) {
  return (
    <div className="req-list" aria-live="polite">
      <div style={{ fontWeight: 600, marginBottom: '0.35rem', color: 'var(--text-main)' }}>Requisitos de seguridad:</div>
      {REQUISITOS.map((r) => {
        const ok = r.ok(password)
        return <div key={r.texto} className={ok ? 'req-ok' : 'req-no'}>{ok ? '✓' : '○'} {r.texto}</div>
      })}
    </div>
  )
}
