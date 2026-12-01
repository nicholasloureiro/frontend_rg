import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('../../../services/serviceOrderService', () => ({
  serviceOrderService: { getServiceOrderById: vi.fn().mockResolvedValue({ id: 58, vouchers: [] }), changePhase: vi.fn() },
}))
vi.mock('../../../utils/swal', () => ({ toastSuccess: vi.fn() }))

import ChangePhaseModal from '../ChangePhaseModal'

const H = { hidden: true }
const optionValues = () =>
  screen.getAllByRole('option', H).map((o) => o.value).filter(Boolean)

describe('ChangePhaseModal', () => {
  it('em CANCELADA não abre a lista vazia: vira "Desfazer cancelamento" com as fases do fluxo', async () => {
    render(<ChangePhaseModal order={{ id: 58 }} phase="CANCELADA" onClose={() => {}} onDone={() => {}} />)
    expect(screen.getByRole('heading', { ...H, name: 'Desfazer cancelamento - OS #58' })).toBeInTheDocument()
    expect(optionValues()).toEqual(['PENDENTE', 'EM_PRODUCAO', 'AGUARDANDO_RETIRADA', 'AGUARDANDO_DEVOLUCAO', 'FINALIZADO'])
  })

  it('nas outras fases continua só voltando no fluxo', () => {
    render(<ChangePhaseModal order={{ id: 9 }} phase="AGUARDANDO_RETIRADA" onClose={() => {}} onDone={() => {}} />)
    expect(optionValues()).toEqual(['PENDENTE', 'EM_PRODUCAO'])
  })
})
