import { describe, it, expect } from 'vitest'
import { ACCESSORIES, selectedAccessoryKeys, joinFilled } from '../osItems'

describe('ACCESSORIES', () => {
  it('lista os acessórios na ordem do formulário, com meia', () => {
    expect(ACCESSORIES.map((a) => a.key)).toEqual([
      'suspensorio',
      'passante',
      'lenco',
      'gravata',
      'cinto',
      'sapato',
      'meia',
      'colete',
    ])
    expect(ACCESSORIES.find((a) => a.key === 'meia').label).toBe('Meia')
  })
})

describe('selectedAccessoryKeys', () => {
  it('devolve as chaves marcadas no formulário', () => {
    expect(selectedAccessoryKeys({ lenco: true, meia: true, cinto: false })).toEqual([
      'lenco',
      'meia',
    ])
  })
})

describe('joinFilled', () => {
  it('junta só as partes preenchidas', () => {
    expect(joinFilled(['Azul', '', null, 'lisa'])).toBe('Azul - lisa')
    expect(joinFilled(['Azul'])).toBe('Azul')
    expect(joinFilled(['', undefined])).toBe('')
  })

  it('aceita separador próprio', () => {
    expect(joinFilled(['a', 'b'], ' · ')).toBe('a · b')
  })
})
