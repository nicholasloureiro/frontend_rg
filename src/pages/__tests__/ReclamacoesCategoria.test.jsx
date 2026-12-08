import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  summary: vi.fn(),
  reasons: vi.fn(),
  user: { person: { id: 1, name: 'Ana Admin', person_type: { type: 'ADMINISTRADOR' } } },
}))
vi.mock('../../services/complaintService', () => ({
  listComplaints: mocks.list,
  createComplaint: mocks.create,
  updateComplaint: mocks.update,
  deleteComplaint: vi.fn(),
  getComplaintSummary: mocks.summary,
}))
vi.mock('../../services/reasonService', () => ({ listReasons: mocks.reasons }))
vi.mock('../../services/employeeService', () => ({
  getEmployees: vi.fn(() => Promise.resolve([{ person_id: 1, name: 'Ana Admin', active: true }])),
}))
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user, isLoading: false }) }))
vi.mock('../../components/Header', () => ({ default: ({ nomeHeader }) => <h1>{nomeHeader}</h1> }))
vi.mock('sweetalert2', () => {
  const fire = vi.fn(() => Promise.resolve({}))
  return { default: { fire, mixin: () => ({ fire }) } }
})

import Reclamacoes from '../Reclamacoes'

const antigo = { id: 10, date: '2026-11-02', kind: 'ERRO', employee_id: 1, employee_name: 'Ana Admin', relato: 'Calça curta', solucao: '', category: null }
const novo = { ...antigo, id: 11, relato: 'Sapato velho', category: { id: 2, name: 'Sapato descolado/velho' } }

beforeEach(() => {
  mocks.list.mockReset().mockResolvedValue({ results: [antigo, novo], count: 2, page: 1, total_pages: 1 })
  mocks.summary.mockReset().mockResolvedValue({
    total: 2,
    by_employee: [],
    by_month: [],
    by_category: [
      { category_id: 2, name: 'Sapato descolado/velho', count: 1 },
      { category_id: null, name: 'Sem categoria', count: 1 },
    ],
  })
  mocks.reasons.mockReset().mockResolvedValue([
    { id: 1, name: 'Medida errada (curta)', kind: 'RECLAMACAO', is_active: true, sort_order: 0 },
    { id: 2, name: 'Sapato descolado/velho', kind: 'RECLAMACAO', is_active: true, sort_order: 1 },
  ])
  mocks.create.mockReset().mockResolvedValue({ id: 12 })
  mocks.update.mockReset().mockResolvedValue({ id: 10 })
})

const renderPage = () => render(<MemoryRouter><Reclamacoes /></MemoryRouter>)

describe('Erros e reclamações — categoria', () => {
  it('busca só os motivos ativos de RECLAMACAO e mostra a coluna, com "Sem categoria" nos antigos', async () => {
    renderPage()
    const table = await screen.findByRole('table')
    expect(mocks.reasons).toHaveBeenCalledWith('RECLAMACAO', expect.objectContaining({ includeInactive: false }))
    expect(within(table).getByRole('columnheader', { name: 'Categoria' })).toBeInTheDocument()
    const rows = within(table).getAllByRole('row')
    expect(rows[1]).toHaveTextContent('Sem categoria')
    expect(rows[2]).toHaveTextContent('Sapato descolado/velho')
  })

  it('o resumo ganha o gráfico por categoria', async () => {
    renderPage()
    const chart = await screen.findByRole('list', { name: /Por categoria/ })
    expect(chart).toHaveTextContent('Sapato descolado/velho')
    expect(chart).toHaveTextContent('Sem categoria')
  })

  it('filtrar por "Sem categoria" manda category_id=none', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('table')
    await user.selectOptions(screen.getByLabelText('Categoria'), 'none')
    await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ category_id: 'none', page: 1 }), expect.anything()))
  })

  it('registrar exige a categoria e envia category_id', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: /^Registrar$/ }))
    await user.click(screen.getByRole('radio', { name: 'Erro' }))
    await user.type(screen.getByLabelText('Relato *'), 'Botão saiu')
    // The dialog's submit is the last "Registrar" (the toolbar one stays behind it).
    await user.click(screen.getAllByRole('button', { name: 'Registrar' }).at(-1))
    expect(await screen.findByText('Escolha a categoria.')).toBeInTheDocument()
    expect(mocks.create).not.toHaveBeenCalled()

    await user.selectOptions(screen.getByLabelText('Categoria *'), '1')
    await user.click(screen.getAllByRole('button', { name: 'Registrar' }).at(-1))
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ category_id: 1, relato: 'Botão saiu' })))
  })

  it('editar registro antigo sem categoria salva sem exigir nem enviar category_id', async () => {
    const user = userEvent.setup()
    renderPage()
    const table = await screen.findByRole('table')
    await user.click(within(within(table).getAllByRole('row')[1]).getByRole('button', { name: 'Editar' }))
    expect(screen.getByLabelText('Categoria (opcional)')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(mocks.update).toHaveBeenCalled())
    expect(mocks.update.mock.calls[0][1]).not.toHaveProperty('category_id')
  })
})
