import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import doisTernos from '../../utils/__tests__/fixtures/dois-ternos.json'

// The draft endpoint answers success: true with warnings for what it did not
// store; the page used to show "Rascunho salvo!" regardless. A correction from
// the contract must also not run the whole wizard's rules.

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

let loc = null
function Spy() {
  loc = useLocation()
  return null
}

const renderAt = (entry) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Spy />
      <Routes>
        <Route path="/ordens/:id" element={<OrdemServico />} />
        <Route path="/ordens/:id/contrato" element={<p>Tela do contrato</p>} />
      </Routes>
    </MemoryRouter>
  )

// OS recém-saída da Triagem: sem datas, total zero.
function triagemOrder() {
  const order = structuredClone(doisTernos)
  Object.assign(order.ordem_servico, { data_evento: '', data_retirada: '', data_devolucao: '', data_prova: '' })
  order.ordem_servico.pagamento = { ...order.ordem_servico.pagamento, total: 0, sinal: 0, restante: 0, payment_details: [] }
  return order
}

const fireTitles = () => mocks.fire.mock.calls.map(([arg]) => arg?.title)

beforeEach(() => {
  mocks.getServiceOrderById.mockReset().mockResolvedValue(structuredClone(doisTernos))
  mocks.updateServiceOrder.mockReset()
  mocks.fire.mockClear()
  mocks.role = 'ATENDENTE'
})

describe('avisos do servidor ao salvar', () => {
  it('rascunho com aviso não diz "Rascunho salvo!" e lista o que ficou de fora', async () => {
    mocks.updateServiceOrder.mockResolvedValue({
      success: true,
      message: 'Rascunho salvo com sucesso',
      warnings: [{ code: 'item_ignorado', message: '1 item(ns) com texto longo demais não foram salvos.' }],
    })
    renderAt({ pathname: '/ordens/1207', state: { phase: 'AGUARDANDO_RETIRADA' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    await userEvent.click(screen.getByRole('button', { name: /Salvar rascunho/ }))
    await waitFor(() => expect(fireTitles()).toContain('Salvo, mas parte não foi gravada'))
    expect(fireTitles()).not.toContain('Rascunho salvo!')
    const call = mocks.fire.mock.calls.find(([arg]) => arg?.title === 'Salvo, mas parte não foi gravada')
    expect(call[0].html).toContain('texto longo demais')
  })

  it('rascunho sem aviso continua com a confirmação normal', async () => {
    mocks.updateServiceOrder.mockResolvedValue({ success: true, message: 'Rascunho salvo com sucesso', warnings: [] })
    renderAt({ pathname: '/ordens/1207', state: { phase: 'AGUARDANDO_RETIRADA' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    await userEvent.click(screen.getByRole('button', { name: /Salvar rascunho/ }))
    await waitFor(() => expect(fireTitles()).toContain('Rascunho salvo!'))
  })

  it('correção com aviso de CPF fica na etapa Cliente em vez de voltar ao contrato', async () => {
    mocks.updateServiceOrder.mockResolvedValue({
      success: true,
      warnings: [{ code: 'cpf_ja_cadastrado', field: 'cpf', message: 'CPF já cadastrado para FULANO.' }],
    })
    renderAt({ pathname: '/ordens/1207', search: '?etapa=cliente&voltar=contrato', state: { phase: 'PENDENTE' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    await userEvent.click(screen.getByRole('button', { name: /Salvar e voltar ao contrato/ }))
    await waitFor(() => expect(fireTitles()).toContain('Salvo, mas parte não foi gravada'))
    expect(loc.pathname).toBe('/ordens/1207')
    expect(screen.getByText('CPF já cadastrado para FULANO.')).toBeInTheDocument()
  })

  // fix-cpf + fix-crit: one dialog lists the item limit and the CPF of
  // another person, and the CPF field offers "Usar este cliente" again.
  it('rascunho com CPF de outra pessoa e peças não salvas mostra os dois avisos e oferece usar o cadastro', async () => {
    mocks.updateServiceOrder.mockResolvedValue({
      success: true,
      warnings: [
        {
          code: 'itens_nao_salvos',
          field: 'extras',
          limit: 1000,
          tipo: 'paleto',
          message: 'Peças e acessórios não foram salvos neste rascunho: o campo Extras (paleto) passa de 1000 caracteres.',
        },
        {
          code: 'cpf_ja_cadastrado',
          field: 'cpf',
          message: 'CPF já cadastrado para FULANO. Use o cadastro existente ou corrija o CPF.',
          person: { id: 77, name: 'FULANO' },
        },
      ],
    })
    renderAt({ pathname: '/ordens/1207', state: { phase: 'AGUARDANDO_RETIRADA' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    await userEvent.click(screen.getByRole('button', { name: /Salvar rascunho/ }))
    await waitFor(() => expect(fireTitles()).toContain('Salvo, mas parte não foi gravada'))
    expect(fireTitles()).not.toContain('Rascunho salvo!')
    const call = mocks.fire.mock.calls.find(([arg]) => arg?.title === 'Salvo, mas parte não foi gravada')
    expect(call[0].html).toContain('passa de 1000 caracteres')
    expect(call[0].html).toContain('CPF já cadastrado para FULANO')
    expect(call[0].html).toContain('Os dados do cliente não foram gravados')
    expect(await screen.findByRole('button', { name: /Usar o cadastro de Fulano/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Corrigir CPF/ })).toBeInTheDocument()
  })
})

describe('correção a partir do contrato', () => {
  it('corrigir o cliente de uma OS da Triagem salva sem cobrar datas nem total', async () => {
    mocks.getServiceOrderById.mockResolvedValue(triagemOrder())
    mocks.updateServiceOrder.mockResolvedValue({ success: true, warnings: [] })
    renderAt({ pathname: '/ordens/1207', search: '?etapa=cliente&voltar=contrato', state: { phase: 'PENDENTE' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    await userEvent.click(screen.getByRole('button', { name: /Salvar e voltar ao contrato/ }))
    await waitFor(() => expect(loc.pathname).toBe('/ordens/1207/contrato'))
    const [, payload, draft] = mocks.updateServiceOrder.mock.calls[0]
    expect(draft).toBe(true)
    expect(payload.ordem_servico).not.toHaveProperty('pagamento')
  })

  it('corrigir itens de uma OS finalizada com datas antigas fora de ordem salva sem mudar datas', async () => {
    const order = structuredClone(doisTernos)
    Object.assign(order.ordem_servico, { data_evento: '2026-09-10', data_retirada: '2026-09-12' })
    order.data_finalizado = '2026-09-20'
    mocks.role = 'ADMINISTRADOR'
    mocks.getServiceOrderById.mockResolvedValue(order)
    mocks.updateServiceOrder.mockResolvedValue({ success: true })
    renderAt({ pathname: '/ordens/1207', search: '?etapa=itens&voltar=contrato', state: { phase: 'FINALIZADO' } })
    await screen.findByRole('heading', { level: 1, name: /OS #1207/ })
    await userEvent.click(screen.getByRole('button', { name: /Salvar e voltar ao contrato/ }))
    await waitFor(() => expect(loc.pathname).toBe('/ordens/1207/contrato'))
    const [, payload, draft] = mocks.updateServiceOrder.mock.calls[0]
    expect(draft).toBe(false)
    expect(payload.ordem_servico.data_retirada).toBe('2026-09-12')
  })
})
