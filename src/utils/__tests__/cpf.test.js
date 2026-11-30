import { describe, it, expect } from 'vitest'
import { sanitizeCpfInput, cpfError } from '../cpf'

describe('sanitizeCpfInput', () => {
  it('mantém só dígitos', () => {
    expect(sanitizeCpfInput('529.982.247-25')).toBe('52998224725')
  })

  it('corta no 11º dígito (12º dígito digitado ou colado é descartado)', () => {
    expect(sanitizeCpfInput('529982247251')).toBe('52998224725')
    expect(sanitizeCpfInput('529.982.247-25 99')).toBe('52998224725')
  })

  it.each([[null], [undefined], ['']])('devolve string vazia para %j', (v) => {
    expect(sanitizeCpfInput(v)).toBe('')
  })
})

describe('cpfError', () => {
  it('pede o CPF quando vazio', () => {
    expect(cpfError('')).toBe('CPF é obrigatório')
    expect(cpfError(null)).toBe('CPF é obrigatório')
    expect(cpfError('...-')).toBe('CPF é obrigatório')
  })

  it('diz quantos dígitos faltam', () => {
    expect(cpfError('529.982.247-2')).toBe('CPF incompleto: faltam 1 dígito')
    expect(cpfError('529.982')).toBe('CPF incompleto: faltam 5 dígitos')
  })

  it('recusa mais de 11 dígitos em vez de tratar como válido', () => {
    expect(cpfError('529982247251')).toBe('CPF deve ter 11 dígitos')
  })

  it('aponta dígito verificador errado', () => {
    expect(cpfError('529.982.247-24')).toBe(
      'CPF inválido: dígitos verificadores não conferem',
    )
    expect(cpfError('111.111.111-11')).toBe(
      'CPF inválido: dígitos verificadores não conferem',
    )
  })

  it.each(['529.982.247-25', '52998224725', '111.444.777-35'])(
    'aceita CPF válido %s',
    (cpf) => {
      expect(cpfError(cpf)).toBeNull()
    },
  )
})
