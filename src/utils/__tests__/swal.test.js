import { describe, it, expect } from 'vitest'
import { confirmOptions, TOAST_OPTIONS, DANGER } from '../swal'

describe('confirmOptions', () => {
  it('confirmação comum: cancelar visível com rótulo seguro', () => {
    const opts = confirmOptions({ title: 'Confirmar devolução', confirmText: 'Marcar como devolvida' })
    expect(opts.showCancelButton).toBe(true)
    expect(opts.cancelButtonText).toBe('Manter como está')
    expect(opts.confirmButtonText).toBe('Marcar como devolvida')
    expect(opts.focusCancel).toBe(false)
    // A white cancel colour made the button invisible (white text on white).
    expect(opts.cancelButtonColor).toBeUndefined()
  })

  it('ação destrutiva começa com o foco em cancelar e confirma em vermelho', () => {
    const opts = confirmOptions({ title: 'Excluir', confirmText: 'Excluir OS', destructive: true })
    expect(opts.focusCancel).toBe(true)
    expect(opts.confirmButtonColor).toBe(DANGER)
    expect(opts.icon).toBe('warning')
  })

  it('aceita rótulo de cancelar próprio', () => {
    expect(confirmOptions({ cancelText: 'Voltar' }).cancelButtonText).toBe('Voltar')
  })
})

describe('TOAST_OPTIONS', () => {
  it('toast curto no canto, sem botão', () => {
    expect(TOAST_OPTIONS).toMatchObject({ toast: true, showConfirmButton: false, position: 'top-end' })
    expect(TOAST_OPTIONS.timer).toBeLessThanOrEqual(4000)
  })
})
