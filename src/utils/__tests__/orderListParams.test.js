import { describe, it, expect } from 'vitest'
import {
  DEFAULT_PARAMS,
  PAGE_SIZES,
  parseOrderListParams,
  serializeOrderListParams,
  toApiFilters,
  withTab,
  withFilters,
  safeReturnSearch,
  scrollKey,
} from '../orderListParams'

describe('parseOrderListParams', () => {
  it('URL vazia dá os padrões', () => {
    expect(parseOrderListParams('')).toEqual(DEFAULT_PARAMS)
    expect(DEFAULT_PARAMS).toMatchObject({ aba: 'PENDENTE', pagina: 1, tam: 20, ordem: '-id', busca: '' })
  })

  it('lê todos os campos', () => {
    const p = parseOrderListParams(
      '?aba=AGUARDANDO_RETIRADA&pagina=3&tam=50&busca=silva&ordem=-retirada_date&data=2026-12-05&de=2026-12-01&ate=2026-12-31'
    )
    expect(p).toEqual({
      aba: 'AGUARDANDO_RETIRADA',
      pagina: 3,
      tam: 50,
      busca: 'silva',
      ordem: '-retirada_date',
      data: '2026-12-05',
      de: '2026-12-01',
      ate: '2026-12-31',
    })
  })

  it('aceita URLSearchParams', () => {
    expect(parseOrderListParams(new URLSearchParams('aba=FINALIZADO')).aba).toBe('FINALIZADO')
  })

  it('valores inválidos voltam ao padrão', () => {
    const p = parseOrderListParams('?aba=XPTO&pagina=-2&tam=33&ordem=senha&data=2026-13-40&de=ontem&ate=1')
    expect(p).toEqual(DEFAULT_PARAMS)
  })

  it('página precisa ser inteiro positivo', () => {
    expect(parseOrderListParams('?pagina=2.5').pagina).toBe(1)
    expect(parseOrderListParams('?pagina=abc').pagina).toBe(1)
    expect(parseOrderListParams('?pagina=0').pagina).toBe(1)
  })

  it('busca só com espaços conta como vazia', () => {
    expect(parseOrderListParams('?busca=%20%20').busca).toBe('')
  })

  it('tamanhos de página oferecidos', () => {
    expect(PAGE_SIZES).toEqual([20, 50, 100])
  })
})

describe('serializeOrderListParams', () => {
  it('padrões ficam de fora da URL', () => {
    expect(serializeOrderListParams(DEFAULT_PARAMS)).toBe('')
    expect(serializeOrderListParams({ ...DEFAULT_PARAMS, aba: 'EM_PRODUCAO' })).toBe('aba=EM_PRODUCAO')
  })

  it('ida e volta preserva o estado', () => {
    const p = {
      aba: 'ATRASADO',
      pagina: 2,
      tam: 100,
      busca: 'joão silva',
      ordem: 'renter__name',
      data: '2026-12-05',
      de: '2026-11-01',
      ate: '2026-11-30',
    }
    expect(parseOrderListParams(serializeOrderListParams(p))).toEqual(p)
  })

  it('ordem fixa das chaves para a mesma tela dar a mesma URL', () => {
    const a = serializeOrderListParams({ ...DEFAULT_PARAMS, pagina: 2, aba: 'FINALIZADO' })
    expect(a).toBe('aba=FINALIZADO&pagina=2')
  })

  it('aceita objeto parcial', () => {
    expect(serializeOrderListParams({ busca: ' ana ' })).toBe('busca=ana')
  })
})

describe('toApiFilters', () => {
  it('traduz para os parâmetros da API', () => {
    expect(
      toApiFilters({
        aba: 'PENDENTE',
        pagina: 2,
        tam: 50,
        busca: 'ana',
        ordem: '-id',
        data: '2026-12-05',
        de: '2026-12-01',
        ate: null,
      })
    ).toEqual({
      page: 2,
      page_size: 50,
      ordering: '-id',
      search: 'ana',
      filter_date: '2026-12-05',
      initial_date: '2026-12-01',
    })
  })

  it('sem filtros manda só paginação e ordem', () => {
    expect(toApiFilters(DEFAULT_PARAMS)).toEqual({ page: 1, page_size: 20, ordering: '-id' })
  })
})

describe('withTab e withFilters', () => {
  const p = { ...DEFAULT_PARAMS, aba: 'EM_PRODUCAO', pagina: 4, busca: 'ana', data: '2026-12-05', ordem: 'id' }

  it('trocar de aba volta à página 1 e solta a data da fase', () => {
    expect(withTab(p, 'FINALIZADO')).toEqual({ ...p, aba: 'FINALIZADO', pagina: 1, data: null })
  })

  it('mudar filtro volta à página 1', () => {
    expect(withFilters(p, { busca: 'bia' })).toEqual({ ...p, busca: 'bia', pagina: 1 })
  })
})

describe('safeReturnSearch', () => {
  it('só aceita uma query string da própria lista', () => {
    expect(safeReturnSearch('?aba=FINALIZADO&pagina=2')).toBe('?aba=FINALIZADO&pagina=2')
    expect(safeReturnSearch('')).toBe('')
    expect(safeReturnSearch(undefined)).toBe('')
    expect(safeReturnSearch('//evil.example')).toBe('')
    expect(safeReturnSearch({})).toBe('')
  })
})

describe('scrollKey', () => {
  it('cada combinação de filtros guarda a própria rolagem', () => {
    expect(scrollKey('?aba=FINALIZADO')).not.toBe(scrollKey('?aba=PENDENTE'))
    expect(scrollKey('')).toBe(scrollKey('?'))
  })
})
