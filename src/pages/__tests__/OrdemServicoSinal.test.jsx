import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import doisTernos from '../../utils/__tests__/fixtures/dois-ternos.json'

// Page-level check of the sinal after a save: a row added in this visit only
// gets its ledger id from the server, and the next save must carry it, or
// the backend takes the id-less path and can refuse the save. Services and
// data hooks are stubbed; nothing touches the network.

const mocks = vi.hoisted(() => ({
  getServiceOrderById: vi.fn(),
  updateServiceOrder: vi.fn(),
}))

vi.mock('../../services/serviceOrderService', () => ({
  serviceOrderService: {
    getServiceOrderById: mocks.getServiceOrderById,
    updateServiceOrder: mocks.updateServiceOrder,
  },
}))
vi.mock('../../services/clientService', () => ({ clientService: { buscarPorCPF: vi.fn() } }))
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { person: { person_type: { type: 'ATENDENTE' } } } }),
}))
vi.mock('../../hooks/useColors', () => ({
  default: () => ({
    colors: [{ combined: 'Preto' }, { combined: 'Azul Marinho' }, { combined: 'Branca' }],
    loading: false,
  }),
}))
vi.mock('../../hooks/useBrands', () => ({
  default: () => ({
    brands: [
      { id: 3, description: 'Marca Três' },
      { id: 4, description: 'Marca Quatro' },
    ],
    loading: false,
  }),
}))
vi.mock('../../components/Header', () => ({ default: () => null }))
vi.mock('../../components/ServiceOrderList', () => ({ default: () => null }))
vi.mock('sweetalert2', () => {
  const fire = vi.fn(() => Promise.resolve({}))
  return { default: { fire, mixin: () => ({ fire }) } }
})
// The print falls back to the current contract when the OS has none.
vi.mock('../../services/contractService', () => ({
  getCurrentContract: vi.fn(() => Promise.resolve({ id: 1, version: 1, title: 'CONTRATO DE LOCAÇÃO', clauses: [{ titulo: 'CLÁUSULA 1a', texto: 'Texto.' }], declarations: ['Declaro.'] })),
}))

import OrdemServico from '../OrdemServico'

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/ordens/1207?etapa=pagamento']}>
      <Routes>
        <Route path="/ordens/:id" element={<OrdemServico />} />
      </Routes>
    </MemoryRouter>,
  )

const withLedger = (entries) => {
  const order = structuredClone(doisTernos)
  const paid = entries.reduce((sum, e) => sum + e.amount, 0)
  order.ordem_servico.pagamento = { ...order.ordem_servico.pagamento, pago_total: paid, payment_details: entries }
  return order
}
const a1 = doisTernos.ordem_servico.pagamento.payment_details[0]

beforeEach(() => {
  mocks.getServiceOrderById
    .mockReset()
    .mockResolvedValueOnce(structuredClone(doisTernos))
    .mockResolvedValue(
      withLedger([a1, { id: 'n2', tipo: 'sinal', amount: 300, forma_pagamento: 'dinheiro', parcelas: null, data: '2026-11-30T10:00:00-03:00' }]),
    )
  mocks.updateServiceOrder.mockReset().mockResolvedValue({})
})

describe('OrdemServico — sinal depois de salvar', () => {
  it('a linha de sinal salva volta com o id do livro e o segundo salvamento manda esse id', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('heading', { name: 'Informações de Pagamento' })
    await user.click(screen.getByRole('button', { name: /Adicionar outra forma/ }))
    const nova = screen.getByRole('group', { name: 'Pagamento 2' })
    await user.selectOptions(within(nova).getByLabelText('Forma'), 'dinheiro')
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    await waitFor(() => expect(mocks.getServiceOrderById).toHaveBeenCalledTimes(2))

    await user.selectOptions(within(screen.getByRole('group', { name: 'Pagamento 2' })).getByLabelText('Forma'), 'pix')
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    await waitFor(() => expect(mocks.updateServiceOrder).toHaveBeenCalledTimes(2))

    const first = mocks.updateServiceOrder.mock.calls[0][1].ordem_servico.pagamento.sinal.pagamentos
    const second = mocks.updateServiceOrder.mock.calls[1][1].ordem_servico.pagamento.sinal.pagamentos
    expect(first[1].id).toBeUndefined()
    expect(second.map((p) => [p.id, p.forma_pagamento])).toEqual([
      ['a1', 'pix'],
      ['n2', 'pix'],
    ])
  })
})
