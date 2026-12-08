import { describe, it, expect, vi } from 'vitest'
import {
  SHEET_FONT_STEPS,
  SHEET_PAGE,
  chooseSheetFit,
  fitSheet,
  mmToPx,
  sheetContentSize,
} from '../sheetFit'

// Cada via do contrato tem de caber numa folha A4 em pé. A fonte desce de
// 9 → 8,5 → 8 → 7,5 pt até caber; se nem 7,5 pt couber, a via inteira é
// reduzida em escala — nunca passa para uma segunda folha.

describe('chooseSheetFit (alturas medidas → fonte e escala)', () => {
  it('cabe em 9 pt: fica em 9 pt, sem escala', () => {
    expect(chooseSheetFit([900], 1000)).toEqual({ fontPt: 9, scale: 1 })
  })

  it('altura igual à da folha conta como cabendo', () => {
    expect(chooseSheetFit([1000], 1000)).toEqual({ fontPt: 9, scale: 1 })
  })

  it('desce até o primeiro tamanho que cabe', () => {
    expect(chooseSheetFit([1200, 1100, 990], 1000)).toEqual({ fontPt: 8, scale: 1 })
    expect(chooseSheetFit([1200, 1100, 1050, 1000], 1000)).toEqual({ fontPt: 7.5, scale: 1 })
  })

  it('nem 7,5 pt cabe: fica em 7,5 pt e reduz a via para caber na folha', () => {
    const fit = chooseSheetFit([1600, 1500, 1400, 1250], 1000)
    expect(fit.fontPt).toBe(7.5)
    expect(fit.scale).toBeCloseTo(0.8, 10)
    expect(1250 * fit.scale).toBeLessThanOrEqual(1000)
  })

  it('altura que não deu para medir (0, NaN) não encolhe nada', () => {
    expect(chooseSheetFit([0], 1000)).toEqual({ fontPt: 9, scale: 1 })
    expect(chooseSheetFit([Number.NaN], 1000)).toEqual({ fontPt: 9, scale: 1 })
  })

  it('folha sem altura útil ou sem medidas: 9 pt, sem escala', () => {
    expect(chooseSheetFit([1200], 0)).toEqual({ fontPt: 9, scale: 1 })
    expect(chooseSheetFit([], 1000)).toEqual({ fontPt: 9, scale: 1 })
  })

  it('aceita outra escada de tamanhos', () => {
    expect(chooseSheetFit([1100, 900], 1000, [10, 9])).toEqual({ fontPt: 9, scale: 1 })
  })
})

describe('fitSheet (mede tamanho a tamanho e para no primeiro que cabe)', () => {
  it('não mede tamanhos menores que o necessário', () => {
    const measure = vi.fn((pt) => ({ 9: 1100, 8.5: 980, 8: 900, 7.5: 850 })[pt])
    expect(fitSheet(measure, 1000)).toEqual({ fontPt: 8.5, scale: 1 })
    expect(measure.mock.calls.map(([pt]) => pt)).toEqual([9, 8.5])
  })

  it('mede todos os tamanhos e escala quando nenhum cabe', () => {
    const measure = vi.fn(() => 2000)
    const fit = fitSheet(measure, 1000)
    expect(measure).toHaveBeenCalledTimes(SHEET_FONT_STEPS.length)
    expect(fit).toEqual({ fontPt: 7.5, scale: 0.5 })
  })
})

describe('geometria da folha', () => {
  it('A4 em pé com margem de 8 mm', () => {
    expect(SHEET_PAGE).toMatchObject({ width: 210, height: 297, margin: 8 })
    expect(SHEET_FONT_STEPS).toEqual([9, 8.5, 8, 7.5])
  })

  it('mm viram px CSS (96 px por polegada)', () => {
    expect(mmToPx(25.4)).toBeCloseTo(96, 10)
  })

  it('área útil da via: largura sem as margens e altura sem a faixa do título', () => {
    const semFaixa = sheetContentSize()
    expect(semFaixa.widthMm).toBe(194)
    expect(semFaixa.heightMm).toBe(281)
    const comFaixa = sheetContentSize({ bandMm: 6 })
    expect(comFaixa.heightMm).toBe(275)
    expect(comFaixa.widthPx).toBeCloseTo(mmToPx(194), 10)
    expect(comFaixa.heightPx).toBeCloseTo(mmToPx(275), 10)
  })
})
