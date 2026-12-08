import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'

const mocks = vi.hoisted(() => ({ list: vi.fn(), searchAll: vi.fn() }))
vi.mock('../../services/backendCapabilities', () => ({
  supportsOrderSearch: async () => true,
}))
vi.mock('../../services/serviceOrderService', () => ({
  serviceOrderService: {
    searchServiceOrders: mocks.list,
    getPhaseCounts: async () => ({}),
  },
}))
vi.mock('../../services/osExtrasService', () => ({
  searchOrders: mocks.searchAll,
}))
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { person: { id: 1, person_type: { type: 'ATENDENTE' } } } }),
}))

import ServiceOrderList from '../ServiceOrderList'

let loc = null
function Spy() {
  loc = useLocation()
  return null
}

const renderList = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Spy />
      <Routes>
        <Route path="/ordens" element={<ServiceOrderList />} />
        <Route path="/ordens/:id" element={<p>Tela da OS</p>} />
      </Routes>
    </MemoryRouter>
  )

const OS31 = {
  id: 31,
  client: { name: 'Carla' },
  employee_name: 'Bruno',
  remaining_payment: '0',
  order_date: '2020-01-01',
  devolucao_date: '2020-01-10',
}
const OS40 = { ...OS31, id: 40, client: { name: 'Davi' } }

beforeEach(() => {
  // The table is the remembered view: the focused OS must still be a card.
  localStorage.setItem('ordens-visualizacao', 'table')
  mocks.list.mockReset().mockResolvedValue({ results: [OS31], total_pages: 1 })
  mocks.searchAll.mockReset().mockResolvedValue({ results: [], count: 0 })
})

describe('lista mostrando uma OS (os=<id>)', () => {
  it('pede só aquela OS e mostra o card com as ações da aba, mesmo na visualização em lista', async () => {
    renderList('/ordens?aba=ATRASADO&os=31')
    const card = await screen.findByRole('link', { name: /Abrir OS #31 de Carla/ })
    expect(mocks.list).toHaveBeenCalledWith('ATRASADO', expect.objectContaining({ id: 31 }), expect.anything())
    expect(within(card).getByRole('button', { name: 'Devolução da OS #31' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('Mostrando a OS #31 em Atrasadas')).toBeInTheDocument()
  })

  it('"Ver a aba inteira" volta para a lista da aba', async () => {
    renderList('/ordens?aba=ATRASADO&os=31')
    await screen.findByRole('link', { name: /Abrir OS #31/ })
    await userEvent.click(screen.getByRole('button', { name: 'Ver a aba inteira' }))
    await waitFor(() => expect(loc.search).toBe('?aba=ATRASADO'))
  })

  it('se a API devolver outras OS junto, só a pedida aparece', async () => {
    mocks.list.mockResolvedValue({ results: [OS40, OS31], total_pages: 3 })
    renderList('/ordens?aba=ATRASADO&os=31')
    await screen.findByRole('link', { name: /Abrir OS #31/ })
    expect(screen.queryByRole('link', { name: /Abrir OS #40/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('OS que saiu da aba: avisa e procura em todas as abas', async () => {
    mocks.list.mockResolvedValue({ results: [], total_pages: 1 })
    mocks.searchAll.mockResolvedValue({ results: [{ id: 31, phase: 'FINALIZADO', is_late: false }], count: 1 })
    renderList('/ordens?aba=ATRASADO&os=31')
    expect(await screen.findByText('A OS #31 não está mais em Atrasadas.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Buscar em todas as abas' }))
    expect(mocks.searchAll).toHaveBeenCalledWith('31', expect.anything())
    await waitFor(() => expect(loc.search).toBe('?aba=FINALIZADO&os=31'))
  })

  it('a busca global mostra o card na aba da OS, sem abrir a OS', async () => {
    mocks.list.mockResolvedValue({ results: [OS40], total_pages: 1 })
    mocks.searchAll.mockResolvedValue({
      results: [{ id: 31, phase: 'AGUARDANDO_DEVOLUCAO', is_late: true, client: { name: 'Carla' } }],
      count: 1,
    })
    renderList('/ordens?aba=PENDENTE&tam=50')
    await screen.findByText('Davi')
    await userEvent.type(screen.getByRole('combobox', { name: 'Buscar OS' }), '31')
    await userEvent.click(await screen.findByRole('option', { name: /OS #31/ }))
    await waitFor(() => expect(loc.search).toBe('?aba=ATRASADO&os=31&tam=50'))
    expect(loc.pathname).toBe('/ordens')
  })

  it('"Abrir OS" no resultado da busca abre a OS', async () => {
    mocks.searchAll.mockResolvedValue({
      results: [{ id: 31, phase: 'PENDENTE', is_late: false, client: { name: 'Carla' }, employee_name: 'Bruno' }],
      count: 1,
    })
    renderList('/ordens')
    await screen.findByText('Carla')
    await userEvent.type(screen.getByRole('combobox', { name: 'Buscar OS' }), '31')
    await userEvent.click(await screen.findByRole('button', { name: 'Abrir OS #31' }))
    await waitFor(() => expect(loc.pathname).toBe('/ordens/31'))
  })
})
