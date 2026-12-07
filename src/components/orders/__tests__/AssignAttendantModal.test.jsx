import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mocks = vi.hoisted(() => ({ update: vi.fn(), swalFire: vi.fn() }))
vi.mock('../../../services/serviceOrderService', () => ({
  serviceOrderService: { updateServiceOrder: mocks.update },
}))
vi.mock('../../../services/employeeService', () => ({
  getEmployees: async () => [{ id: 4, role: 'ATENDENTE', active: true, name: 'Bruno' }],
}))
vi.mock('sweetalert2', () => ({
  default: { fire: mocks.swalFire, mixin: () => ({ fire: mocks.swalFire }) },
}))

import AssignAttendantModal from '../AssignAttendantModal'

beforeEach(() => {
  mocks.swalFire.mockReset().mockResolvedValue({})
  mocks.update.mockReset()
})

describe('AssignAttendantModal', () => {
  it('mostra o motivo do 403 quando quem não é administrador troca o atendente depois da locação', async () => {
    mocks.update.mockRejectedValue({
      response: { status: 403, data: { error: 'Só o administrador troca o atendente depois da locação.' } },
    })
    render(<AssignAttendantModal order={{ id: 12, employee_id: 4 }} onClose={vi.fn()} onDone={vi.fn()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Atribuir atendente' }))
    await waitFor(() =>
      expect(mocks.swalFire).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Sem permissão',
          text: 'Só o administrador troca o atendente depois da locação.',
        })
      )
    )
  })
})
