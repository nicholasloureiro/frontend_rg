import { describe, it, expect } from 'vitest'
import { employeePermissions, canCreateEmployee } from '../employeePermissions'

// Round 2: the API now refuses (403/400) what the Funcionários screen used to
// offer everyone — an attendant deactivated the only admin and locked the shop
// out. The screen offers only what the server accepts.

const admin = { person: { id: 1, person_type: { type: 'ADMINISTRADOR' } } }
const atendente = { person: { id: 3, person_type: { type: 'ATENDENTE' } } }

const EMP = {
  admin: { id: 1, name: 'ADMIN', role: 'ADMINISTRADOR', active: true },
  atendente: { id: 3, name: 'ATENDENTE', role: 'ATENDENTE', active: true },
  outra: { id: 5, name: 'OUTRA', role: 'ATENDENTE', active: true },
  desligado: { id: 7, name: 'DESLIGADO', role: 'RECEPÇÃO', active: false },
  adminInativo: { id: 9, name: 'EX-ADMIN', role: 'ADMINISTRADOR', active: false },
}
const lista = Object.values(EMP)

describe('employeePermissions — atendente/recepção', () => {
  it('não ativa nem desativa ninguém, nem a si mesmo', () => {
    for (const emp of lista) {
      expect(employeePermissions(emp, { user: atendente, employees: lista }).canToggle).toBe(false)
    }
  })

  it('edita só os próprios dados e nunca o cargo', () => {
    expect(employeePermissions(EMP.atendente, { user: atendente, employees: lista })).toMatchObject({
      canEdit: true,
      canChangeRole: false,
    })
    expect(employeePermissions(EMP.outra, { user: atendente, employees: lista }).canEdit).toBe(false)
    expect(employeePermissions(EMP.admin, { user: atendente, employees: lista }).canEdit).toBe(false)
  })

  it('não cadastra funcionário novo', () => {
    expect(canCreateEmployee(atendente)).toBe(false)
    expect(canCreateEmployee(null)).toBe(false)
  })
})

describe('employeePermissions — administrador', () => {
  it('ativa e desativa os outros', () => {
    expect(employeePermissions(EMP.outra, { user: admin, employees: lista }).canToggle).toBe(true)
    expect(employeePermissions(EMP.desligado, { user: admin, employees: lista }).canToggle).toBe(true)
    expect(canCreateEmployee(admin)).toBe(true)
  })

  it('nunca desativa a própria conta', () => {
    const p = employeePermissions(EMP.admin, { user: admin, employees: [...lista, { id: 11, role: 'ADMINISTRADOR', active: true }] })
    expect(p.canToggle).toBe(false)
    expect(p.toggleHint).toBe('Você não pode desativar a sua própria conta.')
  })

  it('não desativa nem rebaixa o último administrador ativo', () => {
    const outroAdmin = { id: 2, name: 'OUTRO ADMIN', role: 'ADMINISTRADOR', active: true }
    // O usuário logado é admin; o único admin ativo da lista é outra pessoa
    // (ex.: lista filtrada). O inativo não conta.
    const soUmAtivo = [outroAdmin, EMP.atendente, EMP.adminInativo]
    const p = employeePermissions(outroAdmin, { user: admin, employees: soUmAtivo })
    expect(p.canToggle).toBe(false)
    expect(p.canChangeRole).toBe(false)
    expect(p.toggleHint).toMatch(/último administrador/)
  })

  it('com outro administrador ativo, desativa e troca o cargo de um deles', () => {
    const outroAdmin = { id: 2, name: 'OUTRO ADMIN', role: 'ADMINISTRADOR', active: true }
    const p = employeePermissions(outroAdmin, { user: admin, employees: [EMP.admin, outroAdmin] })
    expect(p).toMatchObject({ canToggle: true, canChangeRole: true, canEdit: true })
  })

  it('reativar um administrador desligado é sempre possível', () => {
    expect(employeePermissions(EMP.adminInativo, { user: admin, employees: lista }).canToggle).toBe(true)
  })

  it('aceita person_id quando a lista manda os dois', () => {
    const self = { id: 99, person_id: 1, role: 'ADMINISTRADOR', active: true }
    expect(employeePermissions(self, { user: admin, employees: [self, EMP.outra] }).canToggle).toBe(false)
  })
})
