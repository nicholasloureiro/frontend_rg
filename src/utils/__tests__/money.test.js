import { describe, it, expect } from 'vitest'
import { toNumber } from '../money'

describe('toNumber', () => {
  it.each([
    ['150', 150],
    ['150.00', 150],
    ['150.5', 150.5],
    ['1.234,56', 1234.56],
    ['R$ 1.234,56', 1234.56],
    ['R$ 1.234,56', 1234.56],
    ['  89,90 ', 89.9],
    ['1.234.567', 1234567],
    ['-10,50', -10.5],
    [150, 150],
    [0, 0],
    [12.34, 12.34],
  ])('converte %j em %d', (entrada, esperado) => {
    expect(toNumber(entrada)).toBe(esperado)
  })

  it.each([[null], [undefined], [''], ['abc'], [NaN], [Infinity]])(
    'devolve 0 para %j',
    (entrada) => {
      expect(toNumber(entrada)).toBe(0)
    },
  )

  it('não divide por 100 um valor inteiro (bug do rascunho: "150" virava 1,50)', () => {
    expect(toNumber('150')).not.toBe(1.5)
  })
})
