import { describe, it, expect } from 'vitest'
import { canBeAttendant, preselectAttendant } from '../attendant'

const user = (type, id = 41, name = 'ANA LIMA') => ({ person: { id, name, person_type: { type } } })

describe('canBeAttendant', () => {
  it('atendente e administrador podem ser o atendente da OS', () => {
    expect(canBeAttendant(user('ATENDENTE'))).toBe(true)
    expect(canBeAttendant(user('ADMINISTRADOR'))).toBe(true)
  })

  it('recepção e usuário sem pessoa não', () => {
    expect(canBeAttendant(user('RECEPÇÃO'))).toBe(false)
    expect(canBeAttendant({ person: null })).toBe(false)
    expect(canBeAttendant(null)).toBe(false)
  })
})

describe('preselectAttendant', () => {
  it('OS sem atendente: o usuário logado vem pré-selecionado', () => {
    expect(preselectAttendant(null, user('ATENDENTE'))).toEqual({ employeeId: 41, preselected: true })
  })

  it('OS com atendente mantém quem já está', () => {
    expect(preselectAttendant(7, user('ATENDENTE'))).toEqual({ employeeId: 7, preselected: false })
  })

  it('quem não pode ser atendente não é pré-selecionado', () => {
    expect(preselectAttendant(null, user('RECEPÇÃO'))).toEqual({ employeeId: null, preselected: false })
  })
})
