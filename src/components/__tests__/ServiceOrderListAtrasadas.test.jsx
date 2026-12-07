import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mocks = vi.hoisted(() => ({ search: vi.fn() }))
vi.mock('../../services/backendCapabilities', () => ({
  supportsOrderSearch: async () => true,
}))
vi.mock('../../services/serviceOrderService', () => ({
  serviceOrderService: {
    searchServiceOrders: mocks.search,
    getPhaseCounts: async () => ({}),
  },
}))
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { person: { id: 1, person_type: { type: 'ATENDENTE' } } } }),
}))

import ServiceOrderList from '../ServiceOrderList'

const renderList = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/ordens" element={<ServiceOrderList />} />
      </Routes>
    </MemoryRouter>
  )

// A return due long ago is late whatever day the suite runs on.
const LATE = {
  id: 31,
  client: { name: 'Carla' },
  remaining_payment: '0',
  order_date: '2020-01-01',
  devolucao_date: '2020-01-10',
  retirada_date: '2020-01-05',
}

beforeEach(() => {
  mocks.search.mockReset().mockResolvedValue({ results: [LATE], total_pages: 1 })
})

describe('aba Atrasadas', () => {
  it('o card mostra o selo ATRASADO e a data de devolução em vermelho', async () => {
    localStorage.setItem('ordens-visualizacao', 'cards')
    renderList('/ordens?aba=ATRASADO')
    const card = await screen.findByRole('link', { name: /Abrir OS #31/ })
    expect(within(card).getByText('ATRASADO')).toBeInTheDocument()
    expect(within(card).getByText('10/01/2020')).toHaveClass('is-late')
    expect(within(card).getByText('05/01/2020')).not.toHaveClass('is-late')
  })

  it('na tabela a data de devolução fica em vermelho', async () => {
    localStorage.setItem('ordens-visualizacao', 'table')
    renderList('/ordens?aba=ATRASADO')
    const cell = await screen.findByText('10/01/2020')
    expect(cell).toHaveClass('cell-late')
    expect(screen.getByText('05/01/2020')).not.toHaveClass('cell-late')
  })

  it('o filtro de data diz que filtra a devolução', async () => {
    localStorage.setItem('ordens-visualizacao', 'table')
    renderList('/ordens?aba=ATRASADO')
    await screen.findByText('10/01/2020')
    expect(screen.getByText('Data de devolução')).toBeInTheDocument()
    expect(screen.queryByText('Data de retirada')).not.toBeInTheDocument()
  })

  it('selecionar oferece "Marcar como devolvidas" em lote', async () => {
    localStorage.setItem('ordens-visualizacao', 'table')
    renderList('/ordens?aba=ATRASADO')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Selecionar OS #31' }))
    const bar = screen.getByRole('region', { name: 'Ações em lote' })
    expect(within(bar).getByRole('button', { name: 'Marcar como devolvidas' })).toBeInTheDocument()
  })
})
