import { describe, it, expect } from 'vitest'
import {
  PALETO_NUMEROS,
  CAMISA_NUMEROS,
  CALCA_NUMEROS,
  MANGA_MEDIDAS,
  CALCA_CINTURA,
  CALCA_PERNA,
  CALCA_AJUSTE_COS,
  CALCA_AJUSTE_COMPRIMENTO,
  CINTO_COMPRIMENTO,
  SAPATO_NUMEROS,
  withPlaceholder,
} from '../osSizes'

const values = (opts) => opts.map((o) => o.value)
const range = (from, to, step = 1) => {
  const out = []
  for (let n = from; n <= to; n += step) out.push(String(n))
  return out
}
const infantis = ['1', '2', '4', '6', '8', '10', '12', '14', '16']

describe('osSizes', () => {
  it('paletó mantém os infantis e acrescenta 34, 36, 38 antes do 40', () => {
    expect(values(PALETO_NUMEROS)).toEqual([
      ...infantis,
      '34',
      '36',
      '38',
      ...range(40, 100, 2),
    ])
  })

  it('calça igual a hoje: infantis e 30 a 80 de 2 em 2', () => {
    expect(values(CALCA_NUMEROS)).toEqual([...infantis, ...range(30, 80, 2)])
  })

  it('camisa igual a hoje: 1 a 20 e letras', () => {
    expect(values(CAMISA_NUMEROS)).toEqual([
      ...range(1, 20),
      'S', 'M', 'L', 'XL', 'XXL', '3XL', 'P', 'G', 'XG', 'XXG', 'EXG',
    ])
  })

  it('manga de 20 a 80', () => {
    expect(values(MANGA_MEDIDAS)).toEqual(range(20, 80))
  })

  it('cós começa por Ajustável e vai de 10 a 80', () => {
    expect(CALCA_CINTURA[0]).toEqual({ value: 'ajustavel', label: 'Ajustável' })
    expect(values(CALCA_CINTURA).slice(1)).toEqual(range(10, 80))
  })

  it('comprimento da calça de 10 a 120', () => {
    expect(values(CALCA_PERNA)).toEqual(range(10, 120))
  })

  it('ajuste do cós de -4 a +4 sem zero, com sinal no rótulo positivo', () => {
    expect(values(CALCA_AJUSTE_COS)).toEqual(['-4', '-3', '-2', '-1', '1', '2', '3', '4'])
    expect(CALCA_AJUSTE_COS[4]).toEqual({ value: '1', label: '+1' })
  })

  it('ajuste do comprimento de -50 a +50 sem zero', () => {
    expect(CALCA_AJUSTE_COMPRIMENTO).toHaveLength(100)
    expect(CALCA_AJUSTE_COMPRIMENTO[0]).toEqual({ value: '-50', label: '-50' })
    expect(CALCA_AJUSTE_COMPRIMENTO[99]).toEqual({ value: '50', label: '+50' })
    expect(values(CALCA_AJUSTE_COMPRIMENTO)).not.toContain('0')
  })

  it('cinto de 70 a 150 e sapato de 1 a 50', () => {
    expect(values(CINTO_COMPRIMENTO)).toEqual(range(70, 150))
    expect(values(SAPATO_NUMEROS)).toEqual(range(1, 50))
  })

  it('withPlaceholder põe a opção vazia na frente sem mutar a lista', () => {
    const opts = withPlaceholder(SAPATO_NUMEROS, 'Selecione o número')
    expect(opts[0]).toEqual({ value: '', label: 'Selecione o número' })
    expect(opts).toHaveLength(SAPATO_NUMEROS.length + 1)
    expect(SAPATO_NUMEROS[0].value).toBe('1')
  })
})
