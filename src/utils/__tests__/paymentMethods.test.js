import { describe, it, expect } from 'vitest'
import {
  PAYMENT_METHODS,
  INSTALLMENT_OPTIONS,
  normalizePaymentMethod,
  splitPaymentMethods,
  paymentMethodLabel,
  paymentMethodOptions,
  paymentMethodFilterOptions,
  needsInstallments,
  mergeTotalsByMethod,
} from '../paymentMethods'

describe('PAYMENT_METHODS', () => {
  it('tem as chaves canônicas em minúsculas', () => {
    expect(PAYMENT_METHODS).toEqual([
      'pix',
      'dinheiro',
      'credito',
      'debito',
      'transferencia',
      'voucher',
    ])
  })
})

describe('normalizePaymentMethod', () => {
  it.each([
    ['PIX', 'pix'],
    [' pix ', 'pix'],
    ['Pix', 'pix'],
    ['Crédito', 'credito'],
    ['CREDITO', 'credito'],
    ['cartão de crédito', 'credito'],
    ['Cartao Credito', 'credito'],
    ['DÉBITO', 'debito'],
    ['cartão de débito', 'debito'],
    ['DINHEIRO', 'dinheiro'],
    ['Transferência', 'transferencia'],
    ['transferência bancária', 'transferencia'],
    ['VOUCHER', 'voucher'],
  ])('%j vira %j', (entrada, esperado) => {
    expect(normalizePaymentMethod(entrada)).toBe(esperado)
  })

  it('mantém chave desconhecida em minúsculas', () => {
    expect(normalizePaymentMethod(' Boleto ')).toBe('boleto')
  })

  it.each([[null], [undefined], [''], ['   ']])('devolve null para %j', (v) => {
    expect(normalizePaymentMethod(v)).toBeNull()
  })
})

describe('splitPaymentMethods', () => {
  it('normaliza e remove duplicadas', () => {
    expect(splitPaymentMethods('pix, PIX')).toEqual(['pix'])
  })

  it('mantém a ordem de aparição', () => {
    expect(splitPaymentMethods('CREDITO, pix, crédito')).toEqual(['credito', 'pix'])
  })

  it('aceita lista e ignora vazios', () => {
    expect(splitPaymentMethods(['Débito', '', null, 'dinheiro'])).toEqual([
      'debito',
      'dinheiro',
    ])
  })

  it.each([[null], [undefined], ['']])('devolve lista vazia para %j', (v) => {
    expect(splitPaymentMethods(v)).toEqual([])
  })
})

describe('paymentMethodLabel', () => {
  it.each([
    ['pix', 'Pix'],
    ['PIX', 'Pix'],
    ['dinheiro', 'Dinheiro'],
    ['credito', 'Crédito'],
    ['debito', 'Débito'],
    ['transferencia', 'Transferência'],
    ['voucher', 'Voucher'],
  ])('%j vira %j', (chave, rotulo) => {
    expect(paymentMethodLabel(chave)).toBe(rotulo)
  })

  it('mostra parcelas no crédito', () => {
    expect(paymentMethodLabel('credito', 3)).toBe('Crédito 3x')
    expect(paymentMethodLabel('credito', '12')).toBe('Crédito 12x')
  })

  it('não mostra parcelas para 1x nem para outros meios', () => {
    expect(paymentMethodLabel('credito', 1)).toBe('Crédito')
    expect(paymentMethodLabel('pix', 3)).toBe('Pix')
  })

  it('chave desconhecida passa com a primeira letra maiúscula', () => {
    expect(paymentMethodLabel('boleto')).toBe('Boleto')
  })

  it.each([[null], [undefined], ['']])('%j vira "Não informado"', (v) => {
    expect(paymentMethodLabel(v)).toBe('Não informado')
  })
})

describe('paymentMethodOptions', () => {
  it('lista as opções canônicas para selects', () => {
    expect(paymentMethodOptions()).toEqual([
      { value: 'pix', label: 'Pix' },
      { value: 'dinheiro', label: 'Dinheiro' },
      { value: 'credito', label: 'Crédito' },
      { value: 'debito', label: 'Débito' },
      { value: 'transferencia', label: 'Transferência' },
      { value: 'voucher', label: 'Voucher' },
    ])
  })
})

describe('parcelas', () => {
  it('só crédito pede parcelas', () => {
    expect(needsInstallments('credito')).toBe(true)
    expect(needsInstallments('Crédito')).toBe(true)
    expect(needsInstallments('debito')).toBe(false)
    expect(needsInstallments(null)).toBe(false)
  })

  it('oferece de 1x a 12x', () => {
    expect(INSTALLMENT_OPTIONS.map((o) => o.value)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ])
    expect(INSTALLMENT_OPTIONS[2]).toEqual({ value: 3, label: '3x' })
  })
})

describe('mergeTotalsByMethod', () => {
  it('soma chaves que só diferem na grafia', () => {
    expect(mergeTotalsByMethod({ pix: 10, PIX: 5 })).toEqual({ pix: 15 })
  })

  it('aceita valores em texto e evita ruído de ponto flutuante', () => {
    expect(
      mergeTotalsByMethod({ Crédito: '0.1', CREDITO: '0.2', dinheiro: '1.234,50' }),
    ).toEqual({ credito: 0.3, dinheiro: 1234.5 })
  })

  it('mantém chaves desconhecidas', () => {
    expect(mergeTotalsByMethod({ Boleto: 7 })).toEqual({ boleto: 7 })
  })

  it('agrupa lançamentos sem forma num balde rotulado "Não informado"', () => {
    const merged = mergeTotalsByMethod({ '': 5, '  ': 2 })
    expect(merged).toEqual({ 'nao informado': 7 })
    expect(paymentMethodLabel(Object.keys(merged)[0])).toBe('Não informado')
  })

  it('devolve objeto vazio para entrada vazia', () => {
    expect(mergeTotalsByMethod(null)).toEqual({})
  })
})

describe('paymentMethodFilterOptions', () => {
  it('lista toda forma que o financeiro pode filtrar, incluindo link e voucher', () => {
    expect(paymentMethodFilterOptions()).toEqual([
      { value: 'pix', label: 'Pix' },
      { value: 'dinheiro', label: 'Dinheiro' },
      { value: 'credito', label: 'Crédito' },
      { value: 'debito', label: 'Débito' },
      { value: 'transferencia', label: 'Transferência' },
      { value: 'link', label: 'Link' },
      { value: 'voucher', label: 'Voucher' },
    ])
  })

  it('link de pagamento é a mesma forma que link', () => {
    expect(normalizePaymentMethod('Link de pagamento')).toBe('link')
    expect(paymentMethodLabel('link')).toBe('Link')
  })

  it('o link não entra nos formulários de lançamento', () => {
    expect(paymentMethodOptions().map((o) => o.value)).not.toContain('link')
  })
})
