import { describe, expect, it } from 'vitest'
import { Building2, Lock, Mail, Phone, Search, User } from 'lucide-react'
import { iconoDeCampo } from './ui'

describe('iconoDeCampo', () => {
  it('elige el ícono según el tipo del campo', () => {
    expect(iconoDeCampo('password')).toBe(Lock)
    expect(iconoDeCampo('email')).toBe(Mail)
    expect(iconoDeCampo('tel')).toBe(Phone)
    expect(iconoDeCampo('search')).toBe(Search)
  })

  it('usa el autocompletado para nombres y empresa', () => {
    expect(iconoDeCampo(undefined, 'given-name')).toBe(User)
    expect(iconoDeCampo('text', 'family-name')).toBe(User)
    expect(iconoDeCampo(undefined, 'organization')).toBe(Building2)
  })

  it('no pone ícono a los demás campos', () => {
    expect(iconoDeCampo('text')).toBeNull()
    expect(iconoDeCampo('number', 'off')).toBeNull()
  })
})
