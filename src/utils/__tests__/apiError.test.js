import { describe, it, expect } from 'vitest'
import { apiErrorMessage, isCpfErrorMessage } from '../apiError'

const respostaCom = (data) => ({ response: { status: 400, data } })

describe('apiErrorMessage', () => {
  it('prefere data.error (formato das views de OS)', () => {
    expect(
      apiErrorMessage(respostaCom({ error: 'CPF inválido. Verifique os dígitos do CPF do cliente.' })),
    ).toBe('CPF inválido. Verifique os dígitos do CPF do cliente.')
  })

  it('cai para detail e depois message', () => {
    expect(apiErrorMessage(respostaCom({ detail: 'Não encontrado.' }))).toBe('Não encontrado.')
    expect(apiErrorMessage(respostaCom({ message: 'Falhou' }))).toBe('Falhou')
  })

  it.each([
    [403, 'You do not have permission to perform this action.', 'Você não tem permissão para esta ação.'],
    [404, 'Not found.', 'Registro não encontrado.'],
    [404, 'No ServiceOrder matches the given query.', 'Registro não encontrado.'],
    [401, 'Authentication credentials were not provided.', 'Sua sessão expirou. Entre novamente.'],
    [401, 'Given token not valid for any token type', 'Sua sessão expirou. Entre novamente.'],
    [405, 'Method "DELETE" not allowed.', 'Ação não permitida.'],
    [429, 'Request was throttled. Expected available in 30 seconds.', 'Muitas tentativas. Aguarde um instante e tente de novo.'],
  ])('traduz a mensagem padrão do DRF em inglês (%i)', (status, detail, esperado) => {
    expect(apiErrorMessage({ response: { status, data: { detail } } }, 'X')).toBe(esperado)
  })

  it('aceita corpo em texto', () => {
    expect(apiErrorMessage(respostaCom('Erro simples'))).toBe('Erro simples')
  })

  it('usa o fallback sem resposta do servidor (rede, timeout)', () => {
    expect(apiErrorMessage(new Error('Network Error'), 'Sem conexão')).toBe('Sem conexão')
    expect(apiErrorMessage(null, 'Sem conexão')).toBe('Sem conexão')
  })

  it('ignora corpo HTML de erro 500', () => {
    expect(apiErrorMessage(respostaCom('<!doctype html><h1>500</h1>'), 'X')).toBe('X')
  })

  it('devolve null por padrão quando não há mensagem', () => {
    expect(apiErrorMessage(respostaCom({}))).toBeNull()
  })
})

describe('isCpfErrorMessage', () => {
  it.each([
    ['CPF inválido. Verifique os dígitos.', true],
    ['cpf já cadastrado', true],
    ['Data inválida', false],
    [null, false],
  ])('%j → %s', (msg, esperado) => {
    expect(isCpfErrorMessage(msg)).toBe(esperado)
  })
})
