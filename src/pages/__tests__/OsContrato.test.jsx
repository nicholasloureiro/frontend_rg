import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import aluguel from '../../utils/__tests__/fixtures/aluguel-completo.json'

const mocks = vi.hoisted(() => ({ getById: vi.fn(), update: vi.fn(), send: vi.fn(), user: null }))
vi.mock('../../utils/sendContract', () => ({ sendContractOnWhatsApp: mocks.send }))
vi.mock('../../services/serviceOrderService', () => ({
  serviceOrderService: { getServiceOrderById: mocks.getById, updateServiceOrder: mocks.update },
}))
vi.mock('../../services/contractService', () => ({
  getCurrentContract: vi.fn(() =>
    Promise.resolve({ id: 2, version: 2, title: 'CONTRATO DE LOCAÇÃO', clauses: [{ titulo: 'CLÁUSULA 1a', texto: 'Novo.' }], declarations: [] })
  ),
}))
// The print copies name brands; the list of brands must not reach the network.
vi.mock('../../services/productService', () => ({
  productService: { buscarMarcas: vi.fn(() => Promise.resolve([])) },
}))
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user }) }))
vi.mock('../../components/Header', () => ({ default: ({ nomeHeader }) => <h1>{nomeHeader}</h1> }))
vi.mock('sweetalert2', () => {
  const fire = vi.fn(() => Promise.resolve({}))
  return { default: { fire, mixin: () => ({ fire }) } }
})

import OsContrato from '../OsContrato'

const admin = { person: { id: 1, person_type: { type: 'ADMINISTRADOR' } } }
const attendant = { person: { id: 2, person_type: { type: 'ATENDENTE' } } }
const contratoV1 = { id: 1, version: 1, title: 'CONTRATO DE LOCAÇÃO', clauses: [{ titulo: 'CLÁUSULA 1a', texto: 'Antigo.' }], declarations: [] }

let loc = null
function Spy() {
  loc = useLocation()
  return null
}

const renderAt = (state) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: '/ordens/1207/contrato', state }]}>
      <Spy />
      <Routes>
        <Route path="/ordens/:id/contrato" element={<OsContrato />} />
        <Route path="/ordens/:id" element={<p>Wizard</p>} />
        <Route path="/ordens" element={<p>Lista</p>} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  mocks.getById.mockReset().mockResolvedValue({ ...structuredClone(aluguel), contrato: contratoV1 })
  mocks.update.mockReset().mockResolvedValue({ success: true })
  mocks.send.mockReset().mockResolvedValue('shared')
  mocks.user = attendant
})

describe('contrato da OS', () => {
  it('editar abre o wizard na etapa certa, lembrando a lista de origem', async () => {
    renderAt({ from: '?aba=EM_PRODUCAO', phase: 'EM_PRODUCAO' })
    await userEvent.click(await screen.findByRole('button', { name: 'Editar pagamento' }))
    expect(loc.pathname + loc.search).toBe('/ordens/1207?etapa=pagamento&voltar=contrato')
    expect(loc.state).toEqual({ from: '?aba=EM_PRODUCAO', phase: 'EM_PRODUCAO' })
  })

  it('OS finalizada: atendente vê e imprime, mas não edita', async () => {
    renderAt({ phase: 'FINALIZADO' })
    expect(await screen.findByRole('button', { name: 'Imprimir' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull()
  })

  it('administrador atualiza uma OS de versão antiga para a atual', async () => {
    mocks.user = admin
    renderAt({ phase: 'FINALIZADO' })
    await userEvent.click(await screen.findByRole('button', { name: 'Atualizar para a versão atual' }))
    expect(mocks.update).toHaveBeenCalledWith('1207', { ordem_servico: { contract_template_id: 2 } })
    expect(mocks.getById).toHaveBeenCalledTimes(2)
  })

  it('"Voltar à lista" volta para a aba de origem', async () => {
    renderAt({ from: '?aba=CANCELADA' })
    await screen.findByRole('button', { name: 'Imprimir' })
    await userEvent.click(screen.getByRole('button', { name: /Voltar à lista/ }))
    expect(loc.pathname + loc.search).toBe('/ordens?aba=CANCELADA')
  })

  it('Imprimir sai em duas folhas A4 em pé: via do cliente e via da loja, cada uma com o contrato inteiro', async () => {
    renderAt({ phase: 'EM_PRODUCAO' })
    const impressao = await screen.findByTestId('contrato-impressao')
    // Fora do #root, para o CSS de impressão esconder o app inteiro.
    expect(impressao.parentElement).toBe(document.body)
    expect(impressao.querySelector('style').textContent).toMatch(/@page\s*\{\s*size: A4 portrait; margin: 8mm;/)
    const folhas = impressao.querySelectorAll('.os-print-sheets__page')
    expect([...folhas].map((f) => f.querySelector('.os-sheet__via').textContent)).toEqual(['VIA DO CLIENTE', 'VIA DA LOJA'])
    folhas.forEach((folha) => {
      expect(within(folha).getByText('Antigo.')).toBeInTheDocument()
      expect(within(folha).getByText(String(aluguel.id))).toBeInTheDocument()
    })
  })

  it('"Enviar no WhatsApp" manda o contrato da OS com o telefone e o nome do cliente', async () => {
    renderAt({ phase: 'EM_PRODUCAO' })
    await userEvent.click(await screen.findByRole('button', { name: 'Enviar no WhatsApp' }))
    expect(mocks.send).toHaveBeenCalledTimes(1)
    const [{ sheetProps, phone, clientName }] = mocks.send.mock.calls[0]
    expect(sheetProps.orderId).toBe(aluguel.id)
    expect(sheetProps.contract).toEqual(contratoV1)
    expect(phone).toBe(sheetProps.form.telefone)
    expect(clientName).toBe(sheetProps.form.nome)
  })
})
