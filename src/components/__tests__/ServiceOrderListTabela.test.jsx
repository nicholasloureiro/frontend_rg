import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'

const mocks = vi.hoisted(() => ({ search: vi.fn(), swalFire: vi.fn(), newBackend: true }))
vi.mock('../../services/backendCapabilities', () => ({
  supportsOrderSearch: async () => mocks.newBackend,
}))
vi.mock('../../services/serviceOrderService', () => ({
  serviceOrderService: {
    searchServiceOrders: mocks.search,
    getPhaseCounts: async () => ({}),
  },
}))
// RECEPÇÃO cannot be the attendant, so an OS without one asks before opening.
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { person: { id: 99, person_type: { type: 'RECEPÇÃO' } } } }),
}))
vi.mock('sweetalert2', () => ({
  default: { fire: mocks.swalFire, mixin: () => ({ fire: mocks.swalFire }) },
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

beforeEach(() => {
  localStorage.setItem('ordens-visualizacao', 'table')
  mocks.newBackend = true
  mocks.swalFire.mockReset().mockResolvedValue({ isConfirmed: false })
  mocks.search.mockReset().mockResolvedValue({
    results: [{ id: 1, client: { name: 'Ana' }, remaining_payment: '0', order_date: '2026-11-30' }],
    total_pages: 1,
  })
})

describe('lista de OS em tabela', () => {
  it('caixas de seleção não mostram texto em inglês (aria-label nem dica)', async () => {
    renderList('/ordens')
    const checkbox = await screen.findByRole('checkbox', { name: 'Selecionar OS #1' })
    const labels = [...document.querySelectorAll('[aria-label],[title]')].map(
      (el) => el.getAttribute('aria-label') || el.getAttribute('title')
    )
    expect(labels.filter((t) => /toggle|select (all|row)/i.test(t))).toEqual([])

    await userEvent.hover(checkbox)
    const tip = await screen.findByRole('tooltip')
    expect(tip).toHaveTextContent('Selecionar OS #1')
  })

  it('trocar o filtro da busca limpa a seleção, mesmo que a OS continue na lista', async () => {
    renderList('/ordens?busca=Ana')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Selecionar OS #1' }))
    expect(screen.getByRole('region', { name: 'Ações em lote' })).toHaveTextContent('1 selecionada')

    expect(screen.getByRole('status')).toHaveTextContent('Só as OS com "Ana" nesta aba.')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar todas' }))
    await waitFor(() => expect(loc.search).not.toContain('busca='))
    await screen.findByRole('checkbox', { name: 'Selecionar OS #1' })
    expect(screen.queryByRole('region', { name: 'Ações em lote' })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Selecionar OS #1' })).not.toBeChecked()
  })

  it('a busca acima das abas procura em todas as fases', async () => {
    renderList('/ordens')
    expect(await screen.findByRole('combobox', { name: 'Buscar OS' })).toHaveAttribute(
      'placeholder',
      'Buscar por cliente, CPF ou nº da OS'
    )
  })

  it('no backend antigo (sem busca global) fica a busca da aba, que filtra pela URL', async () => {
    mocks.newBackend = false
    renderList('/ordens')
    await userEvent.type(await screen.findByPlaceholderText(/Buscar por nome/), 'Ana{Enter}')
    await waitFor(() => expect(loc.search).toContain('busca=Ana'))
  })

  it('OS finalizada sem atendente abre direto, sem pedir atendente', async () => {
    mocks.search.mockResolvedValue({
      results: [
        { id: 5, client: { name: 'Bia' }, remaining_payment: '0', order_date: '2026-11-01', data_finalizado: '2026-11-20', employee_name: '' },
      ],
      total_pages: 1,
    })
    renderList('/ordens?aba=FINALIZADO')
    await userEvent.click(await screen.findByLabelText('Abrir OS #5'))
    await waitFor(() => expect(loc.pathname).toBe('/ordens/5'))
    expect(mocks.swalFire).not.toHaveBeenCalled()
  })
})
