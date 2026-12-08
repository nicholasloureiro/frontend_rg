import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import doisTernos from '../../utils/__tests__/fixtures/dois-ternos.json'

// Header, print button, wizard footer/stepper and the save payload of the OS
// page. Services, data hooks and the PDF generator are stubbed; nothing
// touches the network.

const mocks = vi.hoisted(() => ({
  getServiceOrderById: vi.fn(),
  updateServiceOrder: vi.fn(),
  generateOsPdf: vi.fn(),
  sendContract: vi.fn(),
  swalFire: vi.fn(),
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
vi.mock('../../hooks/useColors', () => ({ default: () => ({ colors: [], loading: false }) }))
vi.mock('../../hooks/useBrands', () => ({
  default: () => ({ brands: [{ id: 3, description: 'Marca Três' }], loading: false }),
}))
vi.mock('../../components/Header', () => ({
  default: ({ nomeHeader }) => <h1>{nomeHeader}</h1>,
}))
vi.mock('../../components/ServiceOrderList', () => ({ default: () => <p>Lista de OS</p> }))
vi.mock('sweetalert2', () => ({ default: { fire: mocks.swalFire, mixin: () => ({ fire: mocks.swalFire }) } }))
// The print falls back to the current contract when the OS has none.
vi.mock('../../services/contractService', () => ({
  getCurrentContract: vi.fn(() => Promise.resolve({ id: 1, version: 1, title: 'CONTRATO DE LOCAÇÃO', clauses: [{ titulo: 'CLÁUSULA 1a', texto: 'Texto.' }], declarations: ['Declaro.'] })),
}))
vi.mock('../../utils/sendContract', () => ({ sendContractOnWhatsApp: mocks.sendContract }))
vi.mock('../../utils/contractPdf', async (importOriginal) => ({
  ...(await importOriginal()),
  saveContractPdf: mocks.generateOsPdf,
}))

import OrdemServico from '../OrdemServico'

let currentPath = ''
function PathSpy() {
  currentPath = useLocation().pathname
  return null
}

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/ordens/1207']}>
      <PathSpy />
      <Routes>
        <Route path="/ordens/:id" element={<OrdemServico />} />
        <Route path="/ordens/" element={<OrdemServico />} />
      </Routes>
    </MemoryRouter>,
  )

const load = (changes = {}) => {
  const order = structuredClone(doisTernos)
  Object.assign(order, changes)
  mocks.getServiceOrderById.mockResolvedValue(order)
  return order
}

beforeEach(() => {
  mocks.getServiceOrderById.mockReset()
  mocks.updateServiceOrder.mockReset().mockResolvedValue({})
  mocks.generateOsPdf.mockReset().mockResolvedValue('contrato-os-1207.pdf')
  mocks.swalFire.mockReset().mockResolvedValue({})
  mocks.sendContract.mockReset().mockResolvedValue('shared')
  load()
})

describe('cabeçalho e impressão', () => {
  it('o cabeçalho diz qual OS e de quem', async () => {
    renderPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'OS #1207 · João Da Silva' })).toBeInTheDocument()
  })

  it('OS em andamento tem "Imprimir OS" no topo, que gera o contrato com os dados da prévia sem sair da tela', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Imprimir OS' }))
    await waitFor(() => expect(mocks.generateOsPdf).toHaveBeenCalledTimes(1))
    const [props] = mocks.generateOsPdf.mock.calls[0]
    expect(props.orderId).toBe(1207)
    expect(props.form.nome).toMatch(/jo[aã]o da silva/i)
    expect(props.items.length).toBeGreaterThan(0)
    expect(props.contract.title).toBe('CONTRATO DE LOCAÇÃO')
    expect(typeof props.brandName).toBe('function')
    expect(currentPath).toBe('/ordens/1207')
  })

  it('"Enviar no WhatsApp" ao lado de Imprimir manda o contrato da prévia para o telefone do cliente', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Enviar no WhatsApp' }))
    await waitFor(() => expect(mocks.sendContract).toHaveBeenCalledTimes(1))
    const [{ sheetProps, phone, clientName }] = mocks.sendContract.mock.calls[0]
    expect(sheetProps.orderId).toBe(1207)
    expect(sheetProps.contract.title).toBe('CONTRATO DE LOCAÇÃO')
    expect(phone).toMatch(/^\+55/)
    expect(clientName).toMatch(/jo[aã]o da silva/i)
    expect(mocks.generateOsPdf).not.toHaveBeenCalled()
    expect(currentPath).toBe('/ordens/1207')
  })

  it('OS finalizada: somente leitura, mas com prévia e "Imprimir OS"', async () => {
    load({ data_finalizado: '2026-12-16' })
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText(/OS finalizada — somente leitura/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Próximo/ })).not.toBeInTheDocument()
    const preview = document.getElementById('os-preview')
    expect(within(preview).getByText('OS #1207')).toBeInTheDocument()
    // A segunda via sai com o contrato.
    expect(within(preview).getByText('CONTRATO DE LOCAÇÃO')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Imprimir OS' }))
    await waitFor(() => expect(mocks.generateOsPdf).toHaveBeenCalledWith(expect.objectContaining({ orderId: 1207 })))
  })

  it('OS recusada também imprime, com o motivo na prévia', async () => {
    load({ data_recusa: '2026-11-25', justification_reason: 'preço', justification_refusal: 'achou caro' })
    renderPage()
    expect(await screen.findByText(/OS recusada — somente leitura/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Imprimir OS' })).toBeInTheDocument()
    expect(within(document.getElementById('os-preview')).getByText('OS RECUSADA')).toBeInTheDocument()
  })

  it('a prévia lista os pagamentos lançados com a forma', async () => {
    renderPage()
    const linhas = await screen.findByRole('list', { name: 'Pagamentos lançados' })
    expect(linhas.textContent.replace(/\s+/g, ' ')).toBe('Sinal · Pix R$ 150,00')
  })

  it('falha ao gerar o PDF avisa e não sai da tela', async () => {
    mocks.generateOsPdf.mockRejectedValueOnce(new Error('canvas'))
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Imprimir OS' }))
    await waitFor(() =>
      expect(mocks.swalFire).toHaveBeenCalledWith(
        expect.objectContaining({ icon: 'error', text: 'Não foi possível gerar o PDF. Tente novamente.' }),
      ),
    )
    expect(currentPath).toBe('/ordens/1207')
  })
})

describe('etapa Cliente', () => {
  it('sem endereço avança: só nome, telefone e CPF são obrigatórios', async () => {
    const order = structuredClone(doisTernos)
    order.client.addresses = []
    mocks.getServiceOrderById.mockResolvedValue(order)
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Próximo: Paletó' }))
    expect(await screen.findByRole('heading', { name: 'Paletó 1' })).toBeInTheDocument()
    expect(within(document.getElementById('os-preview')).getByText('Endereço:').nextSibling.textContent).toBe('—')
  })

  it('o erro aparece uma vez, junto do campo', async () => {
    const user = userEvent.setup()
    renderPage()
    const nome = await screen.findByLabelText(/^Nome/)
    await user.clear(nome)
    await user.click(screen.getByRole('button', { name: 'Próximo: Paletó' }))
    expect(screen.getAllByText('Nome é obrigatório')).toHaveLength(1)
    expect(screen.queryByText(/Por favor, corrija/)).not.toBeInTheDocument()
  })
})

describe('rodapé e etapas', () => {
  it('as etapas são clicáveis e mostram onde estou', async () => {
    const user = userEvent.setup()
    renderPage()
    const etapas = await screen.findByRole('navigation', { name: 'Etapas da OS' })
    expect(within(etapas).getByRole('button', { name: 'Cliente' })).toHaveAttribute('aria-current', 'step')
    await user.click(within(etapas).getByRole('button', { name: 'Pagamento' }))
    expect(await screen.findByText('Informações de Pagamento')).toBeInTheDocument()
    expect(within(etapas).getByRole('button', { name: 'Pagamento' })).toHaveAttribute('aria-current', 'step')
    await user.click(within(etapas).getByRole('button', { name: 'Camisa' }))
    expect(screen.getByRole('heading', { name: 'Detalhes da Camisa' })).toBeInTheDocument()
  })

  it('pular para frente valida a etapa atual', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.clear(await screen.findByLabelText(/^Nome/))
    const etapas = screen.getByRole('navigation', { name: 'Etapas da OS' })
    await user.click(within(etapas).getByRole('button', { name: /^Pagamento/ }))
    expect(screen.getByText('Nome é obrigatório')).toBeInTheDocument()
    expect(within(etapas).getByRole('button', { name: /^Cliente/ })).toHaveAttribute('aria-current', 'step')
  })

  it('Próximo é o único botão principal; Anterior e rascunho são secundários', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Próximo: Paletó' }))
    const proximo = screen.getByRole('button', { name: 'Próximo: Camisa' })
    const anterior = screen.getByRole('button', { name: 'Anterior' })
    const rascunho = screen.getByRole('button', { name: 'Salvar rascunho' })
    expect(proximo.className).toMatch(/custom-btn-primary/)
    expect(anterior.className).not.toMatch(/custom-btn-primary|custom-btn-disabled/)
    expect(rascunho.className).not.toMatch(/custom-btn-primary|custom-btn-secondary/)
  })
})

describe('salvar', () => {
  it('Enter logo depois de digitar o Total grava o total digitado', async () => {
    const user = userEvent.setup()
    renderPage()
    const etapas = await screen.findByRole('navigation', { name: 'Etapas da OS' })
    await user.click(within(etapas).getByRole('button', { name: 'Pagamento' }))
    const total = await screen.findByLabelText(/^Total/)
    await user.clear(total)
    await user.type(total, '28050{Enter}')
    await waitFor(() => expect(mocks.updateServiceOrder).toHaveBeenCalled())
    const [id, payload, draft] = mocks.updateServiceOrder.mock.calls[0]
    expect(id).toBe(1207)
    expect(draft).toBeUndefined()
    expect(payload.ordem_servico.pagamento.total).toBe(280.5)
    expect(payload.ordem_servico.pagamento.restante).toBe(130.5)
  })

  it('depois de finalizar, imprimir não volta para a lista', async () => {
    mocks.swalFire.mockResolvedValue({ isConfirmed: true })
    const user = userEvent.setup()
    renderPage()
    const etapas = await screen.findByRole('navigation', { name: 'Etapas da OS' })
    await user.click(within(etapas).getByRole('button', { name: 'Pagamento' }))
    await user.click(await screen.findByRole('button', { name: 'Finalizar OS' }))
    await waitFor(() => expect(mocks.generateOsPdf).toHaveBeenCalled())
    expect(currentPath).toBe('/ordens/1207')
  })
})
