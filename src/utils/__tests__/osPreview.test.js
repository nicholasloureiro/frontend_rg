import { describe, it, expect } from 'vitest'
import { createItem, itemsReducer } from '../osItems'
import {
  previewItemTitle,
  suitPreviewCards,
  accessoryPreviewLines,
  soldItemOptions,
} from '../osPreview'

const hydrate = (items) => itemsReducer([], { type: 'hydrate', items })
const brandName = (id) => ({ 3: 'Marca Três', 4: 'Marca Quatro' })[id] || 'Não informada'

describe('previewItemTitle', () => {
  it('sem número quando só há uma peça do tipo', () => {
    const items = hydrate([createItem('paleto'), createItem('calca')])
    expect(previewItemTitle(items[0], items)).toBe('Paletó')
  })

  it('numera quando há mais de uma', () => {
    const items = hydrate([createItem('paleto'), createItem('paleto')])
    expect(items.map((i) => previewItemTitle(i, items))).toEqual(['Paletó 1', 'Paletó 2'])
  })
})

describe('suitPreviewCards', () => {
  it('lista só as peças que vão ser gravadas, por conjunto', () => {
    const items = hydrate([
      createItem('paleto', { cor: 'preto', numero: '50' }),
      createItem('paleto', { cor: 'azul', numero: '52' }),
      createItem('camisa'),
      createItem('calca', { cor: 'preto' }),
      createItem('calca', { cor: 'azul' }),
    ])
    const cards = suitPreviewCards(items, { modalidade: 'Aluguel', brandName })
    expect(cards.map((c) => c.title)).toEqual(['Paletó 1', 'Calça 1', 'Paletó 2', 'Calça 2'])
  })

  it('sem peças não mostra cartão nenhum', () => {
    expect(suitPreviewCards([], { modalidade: 'Aluguel', brandName })).toEqual([])
  })

  it('paletó mostra as mesmas linhas de antes', () => {
    const [card] = suitPreviewCards(
      hydrate([createItem('paleto', { numero: '50', cor: 'azul marinho', manga: '62', marca: '3', extras: 'lapela' })]),
      { modalidade: 'Aluguel', brandName },
    )
    expect(card.details).toEqual([
      { label: 'Nº', value: '50' },
      { label: 'Cor', value: 'Azul Marinho' },
      { label: 'Manga', value: '62' },
      { label: 'Marca', value: 'Marca Três' },
      { label: 'Ajuste', value: 'Não' },
      { label: 'Extras', value: 'lapela' },
    ])
  })

  it('ajuste do paletó aparece quando marcado', () => {
    const [card] = suitPreviewCards(
      hydrate([createItem('paleto', { numero: '50', ajuste: '2', ajusteAtivo: true })]),
      { modalidade: 'Aluguel', brandName },
    )
    expect(card.details).toContainEqual({ label: 'Ajuste', value: '2' })
  })

  it('camisa mostra Nº, Cor, Manga, Marca e Extras', () => {
    const [card] = suitPreviewCards(hydrate([createItem('camisa', { cor: 'branca' })]), {
      modalidade: 'Aluguel',
      brandName,
    })
    expect(card.details.map((d) => d.label)).toEqual(['Nº', 'Cor', 'Manga', 'Marca', 'Extras'])
  })

  it('calça mostra os ajustes só quando marcados, em cm', () => {
    const [card] = suitPreviewCards(
      hydrate([
        createItem('calca', {
          cor: 'preto',
          cintura: '88',
          perna: '104',
          ajusteCintura: '2',
          ajusteCinturaAtivo: true,
          ajusteComprimento: '3',
        }),
      ]),
      { modalidade: 'Aluguel', brandName },
    )
    expect(card.details).toEqual([
      { label: 'Nº', value: '' },
      { label: 'Cor', value: 'Preto' },
      { label: 'Cós', value: '88' },
      { label: 'Comprimento', value: '104' },
      { label: 'Marca', value: 'Não informada' },
      { label: 'Ajuste Cós', value: '2 cm' },
      { label: 'Extras', value: '' },
    ])
  })

  it('marca a peça vendida em Aluguel + Venda e mostra peça vazia vendida', () => {
    const items = hydrate([createItem('camisa', { venda: true }), createItem('paleto', { cor: 'preto' })])
    const cards = suitPreviewCards(items, { modalidade: 'Aluguel + Venda', brandName })
    expect(cards.map((c) => [c.title, c.sold])).toEqual([
      ['Paletó', false],
      ['Camisa', true],
    ])
    expect(suitPreviewCards(items, { modalidade: 'Aluguel', brandName }).map((c) => c.sold)).toEqual([false])
  })
})

describe('accessoryPreviewLines', () => {
  it('segue a ordem do catálogo e só junta partes preenchidas', () => {
    const items = hydrate([
      createItem('meia', { cor: 'preto', descricao: 'social' }),
      createItem('gravata', { cor: 'vinho' }),
    ])
    expect(accessoryPreviewLines(items, { modalidade: 'Aluguel', brandName })).toEqual([
      { key: 'gravata', label: 'Gravata', value: 'Vinho', sold: false },
      { key: 'meia', label: 'Meia', value: 'Preto - social', sold: false },
    ])
  })

  it('cinto e sapato com tamanho e marca; passante com extensor', () => {
    const items = hydrate([
      createItem('passante', { cor: 'preto', extensor: true }),
      createItem('cinto', { cor: 'marrom', numero: '90', marca: '3', descricao: 'fivela' }),
      createItem('sapato', { cor: 'preto', numero: '41' }),
    ])
    expect(
      accessoryPreviewLines(items, { modalidade: 'Aluguel', brandName }).map((l) => [l.label, l.value]),
    ).toEqual([
      ['Passante', 'Preto'],
      ['Extensor', 'Sim'],
      ['Cinto', 'Marrom - 90cm - fivela (Marca Três)'],
      ['Sapato', 'Preto - Número 41'],
    ])
  })

  it('venda marca tudo como vendido', () => {
    const lines = accessoryPreviewLines(hydrate([createItem('lenco')]), { modalidade: 'Venda', brandName })
    expect(lines[0].sold).toBe(true)
  })
})

describe('soldItemOptions', () => {
  it('oferece cada item da OS pelo nome do cartão', () => {
    const items = hydrate([createItem('paleto'), createItem('gravata'), createItem('paleto')])
    expect(soldItemOptions(items)).toEqual([
      { value: items[0].uid, label: 'Paletó 1' },
      { value: items[2].uid, label: 'Paletó 2' },
      { value: items[1].uid, label: 'Gravata' },
    ])
  })
})
