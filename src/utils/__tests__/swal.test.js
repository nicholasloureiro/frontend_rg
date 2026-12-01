import { describe, it, expect, vi, afterEach, beforeAll } from 'vitest'
import Swal from 'sweetalert2'
import {
  confirmOptions,
  confirmDestructive,
  toastSuccess,
  alertError,
  alertWarning,
  escapeHtml,
  TOAST_OPTIONS,
  DANGER,
} from '../swal'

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

// Staff type client/employee/product names; SweetAlert renders `title` and `html` as markup, so a
// name like the payload below ran as script in the admin's session (stored XSS, round-2 S4).
describe('nomes digitados nunca viram HTML nos diálogos', () => {
  const PAYLOAD = '<img src=x onerror=alert(1)>'

  beforeAll(() => {
    // jsdom has no matchMedia; SweetAlert asks for it when it opens a popup.
    window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
    // SweetAlert writes `titleText` through innerText, which jsdom does not implement; browsers
    // set it as a text node, which is what this mirrors.
    if (!Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText')) {
      Object.defineProperty(HTMLElement.prototype, 'innerText', {
        configurable: true,
        get() { return this.textContent },
        set(value) { this.textContent = value },
      })
    }
  })

  afterEach(async () => {
    if (Swal.isVisible()) Swal.close()
    await new Promise((r) => setTimeout(r, 0))
    delete window.__xss
  })

  it('confirmOptions manda o título como texto, nunca como HTML', () => {
    const opts = confirmOptions({ title: `Excluir ${PAYLOAD}?` })
    expect(opts.title).toBeUndefined()
    expect(opts.titleText).toBe(`Excluir ${PAYLOAD}?`)
    expect(opts.html).toBeUndefined()
  })

  it('o diálogo de excluir mostra o nome como texto e não cria a tag', async () => {
    confirmDestructive({ title: `Excluir <img src=x onerror="window.__xss=1">?`, confirmText: 'Excluir' })
    const title = await vi.waitFor(() => {
      const el = document.querySelector('.swal2-title')
      if (!el || !el.textContent) throw new Error('diálogo ainda fechado')
      return el
    })
    expect(title.textContent).toBe('Excluir <img src=x onerror="window.__xss=1">?')
    expect(document.querySelector('.swal2-container img:not(.swal2-image)')).toBeNull()
    expect(window.__xss).toBeUndefined()
  })

  it.each([
    ['toastSuccess', () => toastSuccess(`Motivo "${PAYLOAD}" adicionado`)],
    ['alertError', () => alertError(PAYLOAD, PAYLOAD)],
    ['alertWarning', () => alertWarning(PAYLOAD)],
  ])('%s mostra o texto do servidor ou do usuário como texto', async (_name, open) => {
    open()
    const title = await vi.waitFor(() => {
      const el = document.querySelector('.swal2-title')
      if (!el || !el.textContent) throw new Error('diálogo ainda fechado')
      return el
    })
    expect(title.textContent).toContain(PAYLOAD)
    expect(document.querySelector('.swal2-container img:not(.swal2-image)')).toBeNull()
  })

  it('escapeHtml neutraliza a tag para quem monta html', () => {
    expect(escapeHtml(PAYLOAD)).toBe('&lt;img src=x onerror=alert(1)&gt;')
    expect(escapeHtml(`"'&`)).toBe('&quot;&#39;&amp;')
  })
})
