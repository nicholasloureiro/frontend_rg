import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('../../../services/serviceOrderService', () => ({
  serviceOrderService: { getServiceOrderById: vi.fn(), changePhase: vi.fn() },
}))
vi.mock('../../../utils/swal', () => ({ toastSuccess: vi.fn() }))

import UndoCancelModal from '../UndoCancelModal'
import { serviceOrderService } from '../../../services/serviceOrderService'
import { toastSuccess } from '../../../utils/swal'

const H = { hidden: true }
const nbsp = (s) => s.replace(/\u00a0/g, ' ')

const detail = (vouchers) => ({
  id: 58,
  total_value: 404.5,
  total_value_original: 809,
  multa_cancelamento: 404.5,
  data_cancelamento: '2026-11-28',
  vouchers,
  ordem_servico: { pagamento: { payment_details: [] } },
})
const unused = [{ code: 'VCABCD1234', relacao: 'GERADO', amount: 404.5, used: 0, balance: 404.5, status: 'ATIVO', usages: [] }]

describe('UndoCancelModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    serviceOrderService.getServiceOrderById.mockResolvedValue(detail(unused))
  })

  it('explica o que acontece antes do clique: voucher anulado e total restaurado', async () => {
    render(<UndoCancelModal order={{ id: 58 }} onClose={() => {}} onDone={() => {}} />)
    expect(await screen.findByText(/O voucher VCABCD1234/)).toBeInTheDocument()
    expect(nbsp(screen.getByText(/O valor total volta para/).textContent)).toBe(
      'O valor total volta para R$ 809,00 e a multa de R$ 404,50 deixa de existir.'
    )
    expect(screen.getByRole('heading', { ...H, name: 'Desfazer cancelamento - OS #58' })).toBeInTheDocument()
  })

  it('exige escolher a fase de volta e chama change-phase com ela', async () => {
    const onClose = vi.fn()
    const onDone = vi.fn()
    serviceOrderService.changePhase.mockResolvedValue({ success: true })
    render(<UndoCancelModal order={{ id: 58 }} onClose={onClose} onDone={onDone} />)
    await screen.findByText(/O voucher VCABCD1234/)
    fireEvent.click(screen.getByRole('button', { ...H, name: 'Desfazer cancelamento' }))
    expect(serviceOrderService.changePhase).not.toHaveBeenCalled()
    expect(screen.getByText('Escolha a fase para onde a OS volta.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Voltar para a fase'), { target: { value: 'AGUARDANDO_RETIRADA' } })
    fireEvent.click(screen.getByRole('button', { ...H, name: 'Desfazer cancelamento' }))
    await waitFor(() => expect(serviceOrderService.changePhase).toHaveBeenCalledWith(58, 'AGUARDANDO_RETIRADA'))
    expect(onClose).toHaveBeenCalled()
    expect(onDone).toHaveBeenCalled()
    expect(toastSuccess).toHaveBeenCalledWith('Cancelamento da OS #58 desfeito')
  })

  it('voucher já usado: avisa e não deixa confirmar', async () => {
    serviceOrderService.getServiceOrderById.mockResolvedValue(
      detail([{ code: 'VCUSADO001', relacao: 'GERADO', amount: 300, used: 120, balance: 180, status: 'ATIVO', usages: [{ order_id: 77, amount: 120 }] }])
    )
    render(<UndoCancelModal order={{ id: 58 }} onClose={() => {}} onDone={() => {}} />)
    expect(await screen.findByRole('alert', H)).toHaveTextContent(
      'O voucher VCUSADO001 já foi usado na OS #77. Desfaça esse pagamento com voucher antes de desfazer o cancelamento.'
    )
    expect(screen.getByRole('button', { ...H, name: 'Desfazer cancelamento' })).toBeDisabled()
  })

  it('erro do servidor aparece no próprio diálogo e ele continua aberto', async () => {
    const onClose = vi.fn()
    serviceOrderService.changePhase.mockRejectedValue({
      response: { status: 400, data: { error: 'O voucher gerado no cancelamento já foi usado (VCX). Desfaça os pagamentos com esse voucher antes de tirar a OS de CANCELADA.' } },
    })
    render(<UndoCancelModal order={{ id: 58 }} onClose={onClose} onDone={() => {}} />)
    await screen.findByText(/O voucher VCABCD1234/)
    fireEvent.change(screen.getByLabelText('Voltar para a fase'), { target: { value: 'PENDENTE' } })
    fireEvent.click(screen.getByRole('button', { ...H, name: 'Desfazer cancelamento' }))
    expect(await screen.findByRole('alert', H)).toHaveTextContent(/já foi usado \(VCX\)/)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('sem conseguir ler a OS, ainda deixa desfazer com o aviso genérico', async () => {
    serviceOrderService.getServiceOrderById.mockRejectedValue(new Error('rede'))
    render(<UndoCancelModal order={{ id: 58 }} onClose={() => {}} onDone={() => {}} />)
    expect(await screen.findByText(/o voucher gerado no cancelamento é anulado/)).toBeInTheDocument()
    expect(screen.getByRole('button', { ...H, name: 'Desfazer cancelamento' })).toBeEnabled()
  })
})
