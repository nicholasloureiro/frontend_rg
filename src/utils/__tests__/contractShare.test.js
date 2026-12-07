import { describe, it, expect } from 'vitest'
import { contractFileName } from '../contractShare'

describe('contractFileName', () => {
  it('contrato-os-<nº>.pdf', () => {
    expect(contractFileName(1207)).toBe('contrato-os-1207.pdf')
    expect(contractFileName('1207')).toBe('contrato-os-1207.pdf')
  })

  it('OS ainda sem número não inventa um', () => {
    expect(contractFileName(undefined)).toBe('contrato-os.pdf')
    expect(contractFileName('')).toBe('contrato-os.pdf')
  })

  it('nada além de letras, números e hífen vai para o nome do arquivo', () => {
    expect(contractFileName('12/07 ..')).toBe('contrato-os-1207.pdf')
  })
})
