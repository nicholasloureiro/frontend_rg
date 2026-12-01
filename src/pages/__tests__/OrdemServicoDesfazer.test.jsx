import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import doisTernos from '../../utils/__tests__/fixtures/dois-ternos.json'

// A cancelled OS had no way back from the OS page; an admin now gets
// "Desfazer cancelamento" there (staff still only read it).

const mocks = vi.hoisted(() => ({
  getServiceOrderById: vi.fn(),
  updateServiceOrder: vi.fn(),
  fire: vi.fn(() => Promise.resolve({})),
  role: 'ATENDENTE',
}))

vi.mock('../../services/serviceOrderService', () => ({
  serviceOrderService: { getServiceOrderById: mocks.getServiceOrderById, updateServiceOrder: mocks.updateServiceOrder },
}))
vi.mock('../../services/clientService', () => ({ clientService: { buscarPorCPF: vi.fn() } }))
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { person: { id: 4, name: 'Ana', person_type: { type: mocks.role } } } }),
}))
vi.mock('../../hooks/useColors', () => ({ default: () => ({ colors: [], loading: false }) }))
vi.mock('../../hooks/useBrands', () => ({ default: () => ({ brands: [], loading: false }) }))
vi.mock('../../components/Header', () => ({ default: ({ nomeHeader }) => <h1>{nomeHeader}</h1> }))
vi.mock('../../components/ServiceOrderList', () => ({ default: () => <p>Lista de OS</p> }))
vi.mock('sweetalert2', () => ({ default: { fire: mocks.fire, mixin: () => ({ fire: mocks.fire }) } }))
vi.mock('../../services/contractService', () => ({
  getCurrentContract: vi.fn(() => Promise.resolve({ id: 1, version: 1, title: 'CONTRATO', clauses: [], declarations: [] })),
}))

import OrdemServico from '../OrdemServico'

const renderAt = (entry) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/ordens/:id" element={<OrdemServico />} />
        <Route path="/ordens/:id/contrato" element={<p>Tela do contrato</p>} />
      </Routes>
    </MemoryRouter>
  )

function cancelledOrder() {
  const order = structuredClone(doisTernos)
  order.data_cancelamento = '2026-11-28'
  order.total_value_original = 450
  order.multa_cancelamento = 0
  order.vouchers = []
  return order
}

beforeEach(() => {
  mocks.getServiceOrderById.mockReset().mockResolvedValue(cancelledOrder())
  mocks.updateServiceOrder.mockReset()
  mocks.fire.mockClear()
  mocks.role = 'ADMINISTRADOR'
})

describe('desfazer cancelamento na página da OS', () => {
  it('administrador vê o botão e o diálogo explica a consequência', async () => {
    renderAt({ pathname: '/ordens/1207', state: { phase: 'CANCELADA' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    await userEvent.click(screen.getByRole('button', { name: /Desfazer cancelamento/ }))
    expect(await screen.findByText(/O valor total volta para/)).toBeInTheDocument()
    expect(screen.getByLabelText('Voltar para a fase')).toBeInTheDocument()
  })

  it('atendente não vê o botão', async () => {
    mocks.role = 'ATENDENTE'
    renderAt({ pathname: '/ordens/1207', state: { phase: 'CANCELADA' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    expect(screen.queryByRole('button', { name: /Desfazer cancelamento/ })).toBeNull()
  })

  it('OS que não está cancelada não oferece desfazer', async () => {
    mocks.getServiceOrderById.mockResolvedValue(structuredClone(doisTernos))
    renderAt({ pathname: '/ordens/1207', state: { phase: 'AGUARDANDO_RETIRADA' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    expect(screen.queryByRole('button', { name: /Desfazer cancelamento/ })).toBeNull()
  })
})
