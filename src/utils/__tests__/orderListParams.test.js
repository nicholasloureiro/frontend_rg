import { describe, it, expect } from 'vitest'
import {
  DEFAULT_PARAMS,
  ORDERING_OPTIONS,
  PAGE_SIZES,
  parseOrderListParams,
  serializeOrderListParams,
  toApiFilters,
  withTab,
  withFilters,
  safeReturnSearch,
  scrollKey,
  normalizeSearch,
} from '../orderListParams'

describe('parseOrderListParams', () => {
  it('URL vazia dá os padrões', () => {
    expect(parseOrderListParams('')).toEqual(DEFAULT_PARAMS)
    expect(DEFAULT_PARAMS).toMatchObject({ aba: 'PENDENTE', pagina: 1, tam: 20, ordem: '-order_date', busca: '' })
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
      start_date: '2026-12-01',
    })
  })

  it('sem filtros manda só paginação e ordem', () => {
    expect(toApiFilters(DEFAULT_PARAMS)).toEqual({ page: 1, page_size: 20, ordering: '-order_date' })
  })

  it('o período vai como start_date e end_date, os nomes que a lista V2 lê', () => {
    const filters = toApiFilters({ ...DEFAULT_PARAMS, de: '2026-11-01', ate: '2026-11-30' })
    expect(filters).toMatchObject({ start_date: '2026-11-01', end_date: '2026-11-30' })
    expect(filters).not.toHaveProperty('initial_date')
  })
})

describe('ORDERING_OPTIONS', () => {
  it('opções na ordem e com os nomes que a loja usa', () => {
    expect(ORDERING_OPTIONS).toEqual([
      { value: '-order_date', label: 'Atendimento mais recente' },
      { value: 'order_date', label: 'Atendimento mais antigo' },
      { value: '-id', label: 'Nº da OS maior' },
      { value: 'id', label: 'Nº da OS menor' },
      { value: '-total_value', label: 'Maior valor' },
      { value: 'total_value', label: 'Menor valor' },
      { value: 'renter__name', label: 'Cliente A–Z' },
      { value: '-renter__name', label: 'Cliente Z–A' },
      { value: 'retirada_date', label: 'Retirada mais próxima' },
      { value: '-retirada_date', label: 'Retirada mais distante' },
      { value: 'devolucao_date', label: 'Devolução mais próxima' },
      { value: '-devolucao_date', label: 'Devolução mais distante' },
    ])
  })

  it('o padrão é o atendimento mais recente', () => {
    expect(parseOrderListParams('').ordem).toBe('-order_date')
    expect(serializeOrderListParams({ ...DEFAULT_PARAMS, ordem: '-order_date' })).toBe('')
  })

  it('URL salva com o antigo padrão -id continua valendo (Nº da OS maior)', () => {
    const p = parseOrderListParams('?ordem=-id')
    expect(p.ordem).toBe('-id')
    // No longer the default, so it stays in the URL and survives a reload.
    expect(serializeOrderListParams(p)).toBe('ordem=-id')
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

describe('normalizeSearch', () => {
  it('telefone, CPF e nº da OS viram só dígitos', () => {
    expect(normalizeSearch('(34) 90000-0101')).toBe('34900000101')
    expect(normalizeSearch('+55 34 9 0000-0101')).toBe('5534900000101')
    expect(normalizeSearch('900.000.101-38')).toBe('90000010138')
    expect(normalizeSearch('#12')).toBe('12')
    expect(normalizeSearch(' 12 ')).toBe('12')
  })

  it('texto fica como foi digitado, sem espaços nas pontas', () => {
    expect(normalizeSearch('  João Silva ')).toBe('João Silva')
    expect(normalizeSearch('formatura 2026')).toBe('formatura 2026')
  })

  it('pontuação sem dígito não vira busca vazia por engano', () => {
    expect(normalizeSearch('-')).toBe('-')
    expect(normalizeSearch('')).toBe('')
    expect(normalizeSearch(undefined)).toBe('')
  })

  it('a API recebe a busca normalizada', () => {
    expect(toApiFilters({ busca: '(34) 90000-0101' }).search).toBe('34900000101')
  })
})
