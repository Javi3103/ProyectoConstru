import { describe, expect, it } from 'vitest'
import { iconoDeCampo } from './components/ui'

// DEMOSTRACIÓN: esta prueba falla a propósito para mostrar que el workflow de CI detiene un cambio con errores.
// Solo vive en la rama demo/workflow-falla; nunca se fusiona a main.
describe('demostración de CI', () => {
  it('falla a propósito: un campo de texto normal no lleva ícono', () => {
    expect(iconoDeCampo('text')).not.toBeNull()
  })
})
