import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import doisTernos from '../../utils/__tests__/fixtures/dois-ternos.json'

// /ordens and /ordens/:id render the same OrdemServico instance, so leaving
// the OS by the browser's Back must close the form, not only change the URL.

const mocks = vi.hoisted(() => ({ getServiceOrderById: vi.fn() }))

vi.mock('../../services/serviceOrderService', () => ({
  serviceOrderService: { getServiceOrderById: mocks.getServiceOrderById, updateServiceOrder: vi.fn() },
}))
vi.mock('../../services/clientService', () => ({ clientService: { buscarPorCPF: vi.fn() } }))
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { person: { id: 99, name: 'eu', person_type: { type: 'ATENDENTE' } } } }),
}))
vi.mock('../../hooks/useColors', () => ({ default: () => ({ colors: [], loading: false }) }))
vi.mock('../../hooks/useBrands', () => ({ default: () => ({ brands: [], loading: false }) }))
vi.mock('../../components/Header', () => ({ default: ({ nomeHeader }) => <h1>{nomeHeader}</h1> }))
vi.mock('../../components/ServiceOrderList', () => ({ default: () => <p>Lista de OS</p> }))
vi.mock('sweetalert2', () => {
  const fire = vi.fn(() => Promise.resolve({}))
  return { default: { fire, mixin: () => ({ fire }) } }
})
// The print falls back to the current contract when the OS has none.
vi.mock('../../services/contractService', () => ({
  getCurrentContract: vi.fn(() => Promise.resolve({ id: 1, version: 1, title: 'CONTRATO DE LOCAÇÃO', clauses: [{ titulo: 'CLÁUSULA 1a', texto: 'Texto.' }], declarations: ['Declaro.'] })),
}))

import OrdemServico from '../OrdemServico'

let loc = null
let nav = null
function Spy() {
  loc = useLocation()
  nav = useNavigate()
  return null
}

const renderAt = (entries, index) =>
  render(
    <MemoryRouter initialEntries={entries} initialIndex={index}>
      <Spy />
      <Routes>
        <Route path="/ordens" element={<OrdemServico />} />
        <Route path="/ordens/:id" element={<OrdemServico />} />
        <Route path="/ordens/:id/contrato" element={<p>Tela do contrato</p>} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  mocks.getServiceOrderById.mockReset().mockResolvedValue(structuredClone(doisTernos))
})

describe('voltar da OS para a lista', () => {
  it('o Voltar do navegador fecha a OS e mostra a lista na mesma aba', async () => {
    renderAt(
      ['/ordens?aba=AGUARDANDO_RETIRADA', { pathname: '/ordens/1207', state: { from: '?aba=AGUARDANDO_RETIRADA' } }],
      1
    )
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    act(() => nav(-1))
    expect(loc.search).toBe('?aba=AGUARDANDO_RETIRADA')
    await waitFor(() => expect(screen.getByText('Lista de OS')).toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ordens de serviço')
  })

  it('"Voltar à lista" volta para a aba e a página de origem', async () => {
    renderAt([{ pathname: '/ordens/1207', state: { from: '?aba=AGUARDANDO_RETIRADA&pagina=2' } }], 0)
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    await userEvent.click(screen.getByRole('button', { name: /Voltar à lista/ }))
    expect(loc.pathname + loc.search).toBe('/ordens?aba=AGUARDANDO_RETIRADA&pagina=2')
    expect(screen.getByText('Lista de OS')).toBeInTheDocument()
  })

  it('editar a partir do contrato abre direto na etapa e volta ao contrato', async () => {
    renderAt([{ pathname: '/ordens/1207', search: '?etapa=pagamento&voltar=contrato', state: { from: '?aba=PENDENTE' } }], 0)
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    expect(screen.getByRole('heading', { name: 'Informações de Pagamento' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Salvar e voltar ao contrato/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Finalizar OS/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Voltar ao contrato/ }))
    expect(loc.pathname).toBe('/ordens/1207/contrato')
    expect(loc.state).toEqual({ from: '?aba=PENDENTE', phase: undefined })
  })
})
