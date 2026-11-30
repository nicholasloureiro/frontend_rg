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

  it('ponto seguido de exatamente 3 dígitos é milhar em pt-BR ("R$ 1.500" = 1500)', () => {
    expect(toNumber('R$ 1.500')).toBe(1500)
    expect(toNumber('12.000')).toBe(12000)
  })

  it('com ponto e vírgula, o último separador é o decimal', () => {
    expect(toNumber('1,234.56')).toBe(1234.56)
    expect(toNumber('1.234,56')).toBe(1234.56)
  })

  it('continua lendo o formato da API com ponto decimal', () => {
    expect(toNumber('150.00')).toBe(150)
    expect(toNumber('150.5')).toBe(150.5)
    expect(toNumber('0.99')).toBe(0.99)
  })
})
