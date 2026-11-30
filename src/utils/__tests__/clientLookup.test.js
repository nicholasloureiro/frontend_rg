import { describe, it, expect } from 'vitest'
import { mapClientLookup, fillEmptyFields, toPhoneInputValue } from '../clientLookup'

// Shape returned today by GET /api/v1/clients/search/?cpf=
const respostaApi = {
  id: 7,
  name: 'FULANO DE TAL',
  cpf: '52998224725',
  email: 'fulano@exemplo.com',
  phone: '5534999998888',
  address: {
    street: 'RUA A',
    number: '10',
    neighborhood: 'CENTRO',
    city: 'UBERLÂNDIA',
    cep: '38400000',
    complemento: 'AP 1',
  },
}

describe('toPhoneInputValue', () => {
  it.each([
    ['5534999998888', '+5534999998888'],
    ['+5534999998888', '+5534999998888'],
    ['34999998888', '+5534999998888'],
    ['3433334444', '+553433334444'],
  ])('%s vira %s', (entrada, esperado) => {
    expect(toPhoneInputValue(entrada)).toBe(esperado)
  })

  it.each([[null], [undefined], ['']])('devolve vazio para %j', (v) => {
    expect(toPhoneInputValue(v)).toBe('')
  })
})

describe('mapClientLookup', () => {
  it('lê o objeto plano da API (não um array com contacts/addresses)', () => {
    expect(mapClientLookup(respostaApi)).toEqual({
      nome: 'FULANO DE TAL',
      telefone: '+5534999998888',
      email: 'fulano@exemplo.com',
      cep: '38400000',
      rua: 'RUA A',
      numero: '10',
      bairro: 'CENTRO',
      cidade: 'UBERLÂNDIA',
      complemento: 'AP 1',
    })
  })

  it('tolera cliente sem endereço nem contato', () => {
    expect(mapClientLookup({ name: 'X', address: null })).toEqual({
      nome: 'X',
      telefone: '',
      email: '',
      cep: '',
      rua: '',
      numero: '',
      bairro: '',
      cidade: '',
      complemento: '',
    })
  })

  it('devolve null sem cliente', () => {
    expect(mapClientLookup(null)).toBeNull()
    expect(mapClientLookup([])).toBeNull()
  })
})

describe('fillEmptyFields', () => {
  it('preenche só o que está vazio e lista o que preencheu', () => {
    const atual = { nome: 'Digitado', telefone: '', email: undefined, cpf: '529' }
    const { next, filled } = fillEmptyFields(atual, {
      nome: 'Da API',
      telefone: '+5534999998888',
      email: 'x@y.com',
      rua: '',
    })
    expect(next).toEqual({
      nome: 'Digitado',
      telefone: '+5534999998888',
      email: 'x@y.com',
      cpf: '529',
    })
    expect(filled).toEqual(['telefone', 'email'])
  })

  it('não muta o objeto original', () => {
    const atual = { nome: '' }
    fillEmptyFields(atual, { nome: 'A' })
    expect(atual.nome).toBe('')
  })
})
