import { describe, it, expect } from 'vitest'
import { mascaraCPF } from '../Mascaras'

describe('mascaraCPF', () => {
  it.each([
    ['5', '5'],
    ['529', '529'],
    ['5299', '529.9'],
    ['529982', '529.982'],
    ['5299822', '529.982.2'],
    ['529982247', '529.982.247'],
    ['5299822472', '529.982.247-2'],
    ['52998224725', '529.982.247-25'],
  ])('mascara %s progressivamente como %s', (entrada, esperado) => {
    expect(mascaraCPF(entrada)).toBe(esperado)
  })

  it('reaplica a máscara sobre valor já mascarado', () => {
    expect(mascaraCPF('529.982.247-25')).toBe('529.982.247-25')
  })

  it('trunca no 11º dígito em vez de gerar um CPF de 12 dígitos', () => {
    expect(mascaraCPF('529982247251')).toBe('529.982.247-25')
    expect(mascaraCPF('529.982.247-251')).toBe('529.982.247-25')
  })

  it.each([[null], [undefined], ['']])('devolve vazio para %j', (v) => {
    expect(mascaraCPF(v)).toBe('')
  })
})
