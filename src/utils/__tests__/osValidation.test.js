import { describe, it, expect } from 'vitest'
import { validateOsStep, stepAfterJump } from '../osValidation'

const cliente = {
  nome: 'Maria Souza',
  telefone: '+5534999998888',
  cpf: '52998224725',
  isInfant: false,
  email: '',
  cep: '',
  rua: '',
  numero: '',
  bairro: '',
  complemento: '',
  cidade: '',
}

const pagamento = {
  dataPedido: '2026-11-20',
  dataEvento: '2026-12-12',
  dataRetirada: '2026-12-10',
  dataDevolucao: '2026-12-15',
  tipoPagamento: 'Aluguel',
  total: '450.00',
}

describe('validateOsStep — Cliente', () => {
  it('nome, telefone e CPF bastam: endereço é opcional', () => {
    expect(validateOsStep(0, cliente)).toEqual({})
  })

  it('nome e telefone obrigatórios, mesmo com o telefone apagado (undefined)', () => {
    const errors = validateOsStep(0, { ...cliente, nome: '  ', telefone: undefined })
    expect(errors).toEqual({
      nome: 'Nome é obrigatório',
      telefone: 'Telefone é obrigatório',
    })
  })

  it('CPF continua obrigatório e válido, exceto para criança', () => {
    expect(validateOsStep(0, { ...cliente, cpf: '' }).cpf).toBeTruthy()
    expect(validateOsStep(0, { ...cliente, cpf: '529982247' }).cpf).toMatch(/CPF/)
    expect(validateOsStep(0, { ...cliente, cpf: '', isInfant: true })).toEqual({})
  })

  it('endereço começado sem cidade: pede a cidade, que o servidor precisa para guardar o endereço', () => {
    const errors = validateOsStep(0, { ...cliente, rua: 'rua a', numero: '10' })
    expect(Object.keys(errors)).toEqual(['cidade'])
    expect(errors.cidade).toMatch(/cidade/i)
  })

  it('endereço completo passa', () => {
    expect(
      validateOsStep(0, { ...cliente, rua: 'rua a', numero: '10', bairro: 'centro', cidade: 'Uberlândia' }),
    ).toEqual({})
  })
})

describe('validateOsStep — Pagamento', () => {
  const ctx = { items: [], sinalForms: [{ amount: '', forma_pagamento: '' }] }

  it('passa com as datas e o total', () => {
    expect(validateOsStep(5, pagamento, ctx)).toEqual({})
  })

  it('total zero ou vazio é erro', () => {
    expect(validateOsStep(5, { ...pagamento, total: '' }, ctx).total).toBe('Total deve ser maior que zero')
    expect(validateOsStep(5, { ...pagamento, total: '0.00' }, ctx).total).toBe('Total deve ser maior que zero')
  })

  it('OS de parceria pode ter total R$ 0,00; negativo continua erro', () => {
    expect(validateOsStep(5, { ...pagamento, total: '0.00', isPartnership: true }, ctx).total).toBeUndefined()
    expect(validateOsStep(5, { ...pagamento, total: '', isPartnership: true }, ctx).total).toBeUndefined()
    expect(validateOsStep(5, { ...pagamento, total: '-1', isPartnership: true }, ctx).total).toBe('Total não pode ser negativo')
  })

  it('aluguel sem evento vinculado não é erro: o evento é opcional e a data vem dele', () => {
    expect(validateOsStep(5, { ...pagamento, dataEvento: '' }, ctx).dataEvento).toBeUndefined()
  })

  it('retirada depois do evento é erro', () => {
    const errors = validateOsStep(5, { ...pagamento, dataRetirada: '2026-12-13' }, ctx)
    expect(errors.dataRetirada).toBe('A data de retirada não pode ser maior que a data do evento')
  })

  it('venda não pede data do evento nem devolução', () => {
    const errors = validateOsStep(
      5,
      { ...pagamento, tipoPagamento: 'Venda', dataEvento: '', dataDevolucao: '' },
      ctx,
    )
    expect(errors).toEqual({})
  })

  it('sinal com valor exige a forma, e a soma não passa do total', () => {
    const errors = validateOsStep(5, pagamento, {
      items: [],
      sinalForms: [
        { amount: '400.00', forma_pagamento: 'pix' },
        { amount: '100.00', forma_pagamento: '' },
      ],
    })
    expect(errors).toEqual({
      sinal: 'Soma dos sinais não pode exceder o total',
      sinalForma_1: 'Forma de pagamento é obrigatória',
    })
  })

  it('aluguel + venda exige um item vendido', () => {
    const errors = validateOsStep(5, { ...pagamento, tipoPagamento: 'Aluguel + Venda' }, {
      items: [{ venda: false }],
      sinalForms: [],
    })
    expect(errors.itensVendidos).toBe('Selecione pelo menos um item vendido')
  })

  it('etapas de peças não têm campo obrigatório', () => {
    ;[1, 2, 3, 4].forEach((step) => expect(validateOsStep(step, {})).toEqual({}))
  })
})

describe('stepAfterJump', () => {
  it('voltar ou pular para trás nunca é barrado', () => {
    expect(stepAfterJump(4, 1, { total: 'x' })).toBe(1)
  })

  it('avançar valida a etapa atual: com erro fica onde está', () => {
    expect(stepAfterJump(0, 5, { nome: 'Nome é obrigatório' })).toBe(0)
  })

  it('avançar sem erro vai direto à etapa clicada', () => {
    expect(stepAfterJump(0, 5, {})).toBe(5)
  })
})
