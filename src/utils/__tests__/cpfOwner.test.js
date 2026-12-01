import { describe, it, expect } from 'vitest'
import {
  cpfOwnerConflict,
  conflictFromError,
  splitDraftWarnings,
  fillFromOwner,
  ownerNoticeText,
} from '../cpfOwner'

// GET clients/validate-cpf/ answers
const livre = { valid: true, normalized: '52998224725', exists: false, person: null, message: 'CPF válido.' }
const deAlberto = {
  valid: true,
  normalized: '90000010138',
  exists: true,
  person: { id: 9, name: 'ALBERTO FICTICIO DA SILVA', is_infant: false },
  message: 'CPF já cadastrado para ALBERTO FICTICIO DA SILVA.',
}

describe('cpfOwnerConflict', () => {
  it('CPF livre não é conflito', () => {
    expect(cpfOwnerConflict(livre, 63)).toBeNull()
  })

  it('CPF de outra pessoa é conflito e diz de quem é', () => {
    expect(cpfOwnerConflict(deAlberto, 63)).toEqual({ id: 9, name: 'ALBERTO FICTICIO DA SILVA' })
  })

  it('o próprio cliente da OS não é conflito (id como número ou texto)', () => {
    expect(cpfOwnerConflict(deAlberto, 9)).toBeNull()
    expect(cpfOwnerConflict(deAlberto, '9')).toBeNull()
  })

  it('sem cliente atual (Triagem) qualquer dono é conflito', () => {
    expect(cpfOwnerConflict(deAlberto, null)).toEqual({ id: 9, name: 'ALBERTO FICTICIO DA SILVA' })
  })

  it('CPF inválido ou resposta vazia não é conflito', () => {
    expect(cpfOwnerConflict({ ...deAlberto, valid: false }, 1)).toBeNull()
    expect(cpfOwnerConflict(null, 1)).toBeNull()
    expect(cpfOwnerConflict({ exists: true, person: null }, 1)).toBeNull()
  })
})

describe('conflictFromError', () => {
  const body = {
    error: 'CPF já cadastrado para ALBERTO. Use o cadastro existente ou corrija o CPF.',
    code: 'cpf_ja_cadastrado',
    person: { id: 9, name: 'ALBERTO' },
  }

  it('lê o 409 cpf_ja_cadastrado', () => {
    expect(conflictFromError({ response: { status: 409, data: body } })).toEqual({
      message: body.error,
      person: { id: 9, name: 'ALBERTO' },
    })
  })

  it('outros erros não são conflito de CPF', () => {
    expect(conflictFromError({ response: { status: 400, data: { error: 'CPF inválido.' } } })).toBeNull()
    expect(conflictFromError({ response: { status: 409, data: { error: 'Outro conflito' } } })).toBeNull()
    expect(conflictFromError(new Error('Network Error'))).toBeNull()
    expect(conflictFromError(undefined)).toBeNull()
  })
})

describe('splitDraftWarnings', () => {
  it('sem avisos', () => {
    expect(splitDraftWarnings({ success: true })).toEqual({ cpf: null, others: [] })
    expect(splitDraftWarnings(undefined)).toEqual({ cpf: null, others: [] })
  })

  it('separa o aviso de CPF dos demais e descarta avisos sem texto', () => {
    const cpf = { code: 'cpf_ja_cadastrado', field: 'cpf', message: 'CPF já cadastrado para ALBERTO.', person: { id: 9, name: 'ALBERTO' } }
    const evento = { code: 'evento_invalido', message: 'Evento 99 não encontrado.' }
    expect(
      splitDraftWarnings({ warnings: [evento, cpf, { code: 'x', message: '' }, null] })
    ).toEqual({ cpf, others: [evento] })
  })

  it('cpf_invalido também é aviso do campo CPF', () => {
    const cpf = { code: 'cpf_invalido', field: 'cpf', message: 'CPF inválido. Verifique os dígitos.' }
    expect(splitDraftWarnings({ warnings: [cpf] })).toEqual({ cpf, others: [] })
  })
})

describe('fillFromOwner', () => {
  const digitado = {
    nome: 'Teste Cpf',
    telefone: '+5534900001111',
    email: '',
    cep: '38400-000',
    rua: 'Rua Digitada',
    numero: '5',
    bairro: '',
    cidade: 'Uberlândia',
    complemento: '',
  }

  it('o nome é sempre o do cadastro escolhido', () => {
    const dono = { nome: 'ALBERTO', telefone: '', email: '', cep: '', rua: '', numero: '', bairro: '', cidade: '', complemento: '' }
    expect(fillFromOwner(digitado, dono).nome).toBe('ALBERTO')
  })

  it('telefone e e-mail do cadastro substituem o digitado; o que ele não tem fica', () => {
    const dono = { nome: 'ALBERTO', telefone: '+5534911112222', email: '', cep: '', rua: '', numero: '', bairro: '', cidade: '', complemento: '' }
    const next = fillFromOwner(digitado, dono)
    expect(next.telefone).toBe('+5534911112222')
    expect(next.email).toBe('')
    // sem endereço no cadastro: o digitado fica (o servidor só o acrescenta nesse caso)
    expect(next.rua).toBe('Rua Digitada')
    expect(next.numero).toBe('5')
  })

  it('endereço do cadastro entra inteiro, sem misturar com o digitado', () => {
    const dono = { nome: 'ALBERTO', telefone: '', email: 'a@x.com', cep: '38400-100', rua: 'RUA B', numero: '', bairro: 'CENTRO', cidade: 'UBERLÂNDIA', complemento: '' }
    const next = fillFromOwner(digitado, dono)
    expect(next).toMatchObject({ cep: '38400-100', rua: 'RUA B', numero: '', bairro: 'CENTRO', cidade: 'UBERLÂNDIA', complemento: '' })
    expect(next.email).toBe('a@x.com')
    expect(next.telefone).toBe('+5534900001111')
  })

  it('aceita outro nome de campo para o nome (Triagem usa nomeCliente)', () => {
    const dono = { nome: 'ALBERTO', telefone: '', email: '', cep: '', rua: '', numero: '', bairro: '', cidade: '', complemento: '' }
    const next = fillFromOwner({ nomeCliente: 'Outro', telefone: '' }, dono, { nameKey: 'nomeCliente' })
    expect(next.nomeCliente).toBe('ALBERTO')
    expect(next.nome).toBeUndefined()
  })

  it('não muda campos que não são do cliente', () => {
    const dono = { nome: 'ALBERTO', telefone: '', email: '', cep: '', rua: '', numero: '', bairro: '', cidade: '', complemento: '' }
    expect(fillFromOwner({ ...digitado, total: '150' }, dono).total).toBe('150')
  })
})

describe('ownerNoticeText', () => {
  it('nomeia o dono como as outras telas escrevem nomes', () => {
    expect(ownerNoticeText({ id: 9, name: 'ALBERTO FICTICIO DA SILVA' })).toBe(
      'Este CPF já está cadastrado para Alberto Ficticio Da Silva.'
    )
  })

  it('sem nome não inventa um', () => {
    expect(ownerNoticeText({ id: 9, name: '' })).toBe('Este CPF já está cadastrado para outra pessoa.')
  })
})
