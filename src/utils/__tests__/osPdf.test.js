import { describe, it, expect } from 'vitest'
import { VIAS, pdfLayout, placeSheet } from '../osPdf'
import { mmToPx } from '../sheetFit'

// O PDF sai em A4 em pé, uma folha por via: página 1 "VIA DO CLIENTE",
// página 2 "VIA DA LOJA", com o mesmo conteúdo.

describe('pdfLayout', () => {
  it('A4 em pé, margem de 8 mm e faixa do título acima da via', () => {
    const l = pdfLayout()
    expect(l.pageWidth).toBe(210)
    expect(l.pageHeight).toBe(297)
    expect(l.margin).toBe(8)
    expect(l.contentWidth).toBe(194)
    // O título fica acima da imagem: nada é desenhado por cima dele.
    expect(l.titleY).toBeLessThan(l.contentTop)
    expect(l.titleY).toBeGreaterThan(l.margin)
    expect(l.contentTop + l.contentHeight).toBeCloseTo(l.pageHeight - l.margin, 10)
    expect(l.contentWidthPx).toBeCloseTo(mmToPx(194), 10)
  })

  it('uma página por via, cliente primeiro', () => {
    expect(VIAS).toEqual(['VIA DO CLIENTE', 'VIA DA LOJA'])
  })
})

describe('placeSheet', () => {
  it('via que cabe ocupa a largura útil, com a altura na mesma escala', () => {
    const l = pdfLayout()
    const p = placeSheet({ heightPx: mmToPx(200) }, l)
    expect(p.x).toBe(l.margin)
    expect(p.y).toBe(l.contentTop)
    expect(p.width).toBe(194)
    expect(p.height).toBeCloseTo(200, 10)
  })

  it('via reduzida fica centrada e não passa do fim da folha', () => {
    const l = pdfLayout()
    const heightPx = l.contentHeightPx / 0.8
    const p = placeSheet({ heightPx, scale: 0.8 }, l)
    expect(p.width).toBeCloseTo(194 * 0.8, 10)
    expect(p.x).toBeCloseTo(l.margin + (194 - 194 * 0.8) / 2, 10)
    expect(p.y + p.height).toBeLessThanOrEqual(l.pageHeight - l.margin + 1e-9)
  })

  it('escala inválida conta como 1', () => {
    const l = pdfLayout()
    expect(placeSheet({ heightPx: 100, scale: 0 }, l).width).toBe(194)
    expect(placeSheet({ heightPx: 100, scale: 3 }, l).width).toBe(194)
  })
})
