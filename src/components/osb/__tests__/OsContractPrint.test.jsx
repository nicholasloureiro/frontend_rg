import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import OsContractPrint from '../OsContractPrint'
import { sheetContentSize } from '../../../utils/sheetFit'

// As cópias de impressão medem a própria altura e descem a fonte até a via
// caber numa folha; se nem 7,5 pt couber, a via inteira é reduzida (zoom).

const contrato = { title: 'CONTRATO DE LOCAÇÃO', clauses: [{ titulo: 'CLÁUSULA 1a', texto: 'Texto.' }], declarations: ['Declaro.'] }
const props = { orderId: 7, form: { nome: 'ana' }, items: [], payments: [], brandName: () => '', contract: contrato }

const alturaPorFonte = (porPt) =>
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const pt = parseFloat(this.style?.getPropertyValue('--sheet-font')) || 9
    return { height: this.matches('[data-os-sheet]') ? porPt(pt) : 0, width: 0, top: 0, left: 0, bottom: 0, right: 0 }
  })

afterEach(() => vi.restoreAllMocks())

describe('OsContractPrint', () => {
  it('cabe em 9 pt: fonte 9 pt e sem zoom', () => {
    alturaPorFonte(() => 500)
    render(<OsContractPrint {...props} />)
    const sheets = screen.getByTestId('contrato-impressao').querySelectorAll('[data-os-sheet]')
    expect(sheets).toHaveLength(2)
    sheets.forEach((s) => expect(s.style.getPropertyValue('--sheet-font')).toBe('9pt'))
    expect(document.querySelector('.os-print-sheets__page').style.zoom).toBeFalsy()
  })

  it('desce até 8 pt quando 9 e 8,5 não cabem', () => {
    const limite = sheetContentSize().heightPx
    alturaPorFonte((pt) => (pt > 8 ? limite + 50 : limite - 10))
    render(<OsContractPrint {...props} />)
    const sheet = document.querySelector('[data-os-sheet]')
    expect(sheet.style.getPropertyValue('--sheet-font')).toBe('8pt')
  })

  it('nem 7,5 pt cabe: reduz a via com zoom e alarga na mesma proporção', () => {
    const limite = sheetContentSize().heightPx
    alturaPorFonte(() => limite * 2)
    render(<OsContractPrint {...props} />)
    const page = document.querySelector('.os-print-sheets__page')
    expect(page.style.zoom).toBe('0.5')
    // 194 mm ÷ 0,5 (o jsdom já resolve o calc em px).
    expect(parseFloat(page.style.width.replace('calc(', ''))).toBeCloseTo(sheetContentSize().widthPx / 0.5, 1)
    expect(document.querySelector('[data-os-sheet]').style.getPropertyValue('--sheet-font')).toBe('7.5pt')
  })
})
