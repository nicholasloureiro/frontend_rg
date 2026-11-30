import { describe, it, expect } from 'vitest'
import { computePageBreaks, pageSlices, pdfLayout } from '../osPdf'

const block = (top, height) => ({ top, bottom: top + height })

describe('computePageBreaks', () => {
  it('tudo cabe numa página: nenhuma quebra', () => {
    expect(computePageBreaks([block(0, 100), block(100, 200)], 500)).toEqual([])
  })

  it('sem blocos ou altura inválida: nenhuma quebra', () => {
    expect(computePageBreaks([], 500)).toEqual([])
    expect(computePageBreaks([block(0, 900)], 0)).toEqual([])
  })

  it('o bloco que não cabe começa a próxima página em vez de ser cortado', () => {
    // Página de 500: o 3º bloco (400–600) passaria do fim, então a página 2
    // começa no topo dele.
    const blocks = [block(0, 200), block(200, 200), block(400, 200), block(600, 100)]
    expect(computePageBreaks(blocks, 500)).toEqual([400])
  })

  it('várias páginas seguidas', () => {
    const blocks = [0, 1, 2, 3, 4, 5, 6].map((i) => block(i * 150, 150))
    // 3 blocos por página de 500 (450 px), o 4º abre a página seguinte.
    expect(computePageBreaks(blocks, 500)).toEqual([450, 900])
  })

  it('bloco maior que uma página é cortado na altura da página, a partir do topo dele', () => {
    const blocks = [block(0, 100), block(100, 1200), block(1300, 50)]
    // A página 2 começa no bloco grande; ele ocupa 2,4 páginas e é cortado
    // em 600 e 1100; o último bloco (1300–1350) cabe depois do corte.
    expect(computePageBreaks(blocks, 500)).toEqual([100, 600, 1100])
  })

  it('aceita os blocos fora de ordem e ignora blocos de altura zero', () => {
    const blocks = [block(400, 200), block(0, 200), block(250, 0), block(200, 200)]
    expect(computePageBreaks(blocks, 500)).toEqual([400])
  })

  it('o espaço depois do último bloco também é paginado', () => {
    expect(computePageBreaks([block(0, 300)], 500, 1200)).toEqual([500, 1000])
  })

  it('trecho sem blocos maior que uma página também é cortado na altura da página', () => {
    // Entre 100 e 2100 não há bloco: sem cortes ali a fatia teria 2000 px
    // numa página de 1000 e a parte de baixo sairia do papel.
    const breaks = computePageBreaks([block(0, 100), block(2100, 100)], 1000, 2200)
    expect(breaks).toEqual([1000, 2000])
    const slices = pageSlices(breaks, 2200)
    expect(slices.every((s) => s.end - s.start <= 1000)).toBe(true)
  })

  it('quebra sempre avança: blocos sobrepostos não criam página vazia', () => {
    const blocks = [block(0, 450), block(440, 100)]
    expect(computePageBreaks(blocks, 500)).toEqual([440])
  })
})

describe('pageSlices', () => {
  it('transforma quebras em fatias contínuas até a altura total', () => {
    expect(pageSlices([400, 900], 1000)).toEqual([
      { start: 0, end: 400 },
      { start: 400, end: 900 },
      { start: 900, end: 1000 },
    ])
  })

  it('sem quebras: uma fatia só', () => {
    expect(pageSlices([], 300)).toEqual([{ start: 0, end: 300 }])
  })
})

describe('pdfLayout', () => {
  it('duas vias lado a lado em A4 paisagem, com faixa própria para os títulos', () => {
    const l = pdfLayout()
    expect(l.pageWidth).toBe(297)
    expect(l.pageHeight).toBe(210)
    // As duas vias e o espaço entre elas cabem na largura.
    expect(l.rightX + l.viaWidth).toBeLessThanOrEqual(l.pageWidth - l.margin + 1e-9)
    // O título fica acima da área da imagem: nada desenhado por cima dele.
    expect(l.titleY).toBeLessThan(l.contentTop)
    expect(l.contentTop + l.contentHeight).toBeLessThanOrEqual(l.pageHeight - l.margin + 1e-9)
  })

  it('converte a altura útil da página para px do elemento', () => {
    const l = pdfLayout()
    // 800 px de largura ocupam viaWidth mm; a altura em px segue a mesma escala.
    expect(l.pageHeightPx(800)).toBeCloseTo((l.contentHeight * 800) / l.viaWidth, 6)
  })
})
