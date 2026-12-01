import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import doisTernos from '../../utils/__tests__/fixtures/dois-ternos.json'

// Page-level check of the item list wiring: load an OS with two suits, see
// both in the wizard and the preview, and save them all. Services and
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
    <MemoryRouter initialEntries={['/ordens/1207']}>
      <Routes>
        <Route path="/ordens/:id" element={<OrdemServico />} />
      </Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  mocks.getServiceOrderById.mockReset().mockResolvedValue(structuredClone(doisTernos))
  mocks.updateServiceOrder.mockReset().mockResolvedValue({})
})

describe('OrdemServico com vários ternos', () => {
  it('mostra os dois ternos no preview e no passo do paletó', async () => {
    const user = userEvent.setup()
    renderPage()
    const preview = await screen.findByText('ORDEM DE SERVIÇO')
    const card = preview.closest('#os-preview')
    expect(within(card).getByText('Paletó 1')).toBeInTheDocument()
    expect(within(card).getByText('Paletó 2')).toBeInTheDocument()
    expect(within(card).getByText('Calça 2')).toBeInTheDocument()
    // Uma camisa só: título sem número, como antes.
    expect(within(card).getByText('Camisa')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Próximo/ }))
    expect(screen.getByRole('heading', { name: 'Paletó 1' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Paletó 2' })).toBeInTheDocument()
    expect(screen.getByLabelText('Extras — Paletó 2')).toHaveValue('traje da recepção')
  })

  it('salvar rascunho manda todas as peças com o conjunto de cada uma', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('ORDEM DE SERVIÇO')
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    await waitFor(() => expect(mocks.updateServiceOrder).toHaveBeenCalled())
    const [id, payload, draft] = mocks.updateServiceOrder.mock.calls[0]
    expect(id).toBe(1207)
    expect(draft).toBe(true)
    expect(payload.ordem_servico.itens.map((i) => [i.tipo, i.conjunto, i.cor])).toEqual([
      ['paleto', 1, 'Preto'],
      ['camisa', 1, 'Branca'],
      ['calca', 1, 'Preto'],
      ['paleto', 2, 'Azul Marinho'],
      ['calca', 2, 'Azul Marinho'],
    ])
    expect(payload.ordem_servico.acessorios.map((a) => a.tipo)).toEqual(['gravata', 'cinto'])
  })

  it('adicionar um paletó e uma calça: a calça nova já sai com a cor do paletó', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('ORDEM DE SERVIÇO')
    await user.click(screen.getByRole('button', { name: /^Próximo/ }))
    await user.click(screen.getByRole('button', { name: 'Adicionar mais um paletó' }))
    const novo = screen.getByRole('region', { name: 'Paletó 3' })
    await user.click(within(novo).getAllByText('Selecione a cor')[0])
    const menu = document.querySelector('.custom-select-portal-wrapper')
    await user.click(within(menu).getByText('Branca'))
    await user.click(screen.getByRole('button', { name: /^Próximo/ }))
    await user.click(screen.getByRole('button', { name: /^Próximo/ }))
    await user.click(screen.getByRole('button', { name: 'Adicionar mais uma calça' }))
    expect(screen.getByText('Cor e marca acompanham o Paletó 3.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    await waitFor(() => expect(mocks.updateServiceOrder).toHaveBeenCalled())
    const { itens } = mocks.updateServiceOrder.mock.calls[0][1].ordem_servico
    expect(itens.filter((i) => i.conjunto === 3).map((i) => [i.tipo, i.cor])).toEqual([
      ['paleto', 'Branca'],
      ['calca', 'Branca'],
    ])
  })
})
