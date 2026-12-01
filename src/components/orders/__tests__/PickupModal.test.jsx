import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('../../../services/serviceOrderService', () => ({
  serviceOrderService: { pickUpServiceOrder: vi.fn() },
}))
vi.mock('../../../utils/swal', () => ({ toastSuccess: vi.fn() }))
vi.mock('../../../services/osExtrasService', () => ({ getClientVouchers: vi.fn().mockResolvedValue([]) }))

import PickupModal from '../PickupModal'
import { serviceOrderService } from '../../../services/serviceOrderService'

const order = { id: 12, remaining_payment: '404.50' }
const nbsp = (s) => s.replace(/\u00a0/g, ' ')

// Modal.jsx still marks the dialog aria-hidden (fixed in another track), so
// role queries must include hidden elements.
const H = { hidden: true }

describe('PickupModal', () => {
  beforeEach(() => vi.clearAllMocks())

  it('abre com o restante já preenchido e o botão diz o valor', () => {
    render(<PickupModal order={order} onClose={() => {}} onDone={() => {}} />)
    expect(screen.getByLabelText('Valor')).toHaveValue('404,50')
    expect(nbsp(screen.getByRole('button', { ...H, name: /Confirmar retirada/ }).textContent)).toBe(
      'Confirmar retirada e receber R$ 404,50'
    )
  })

  it('sem forma de pagamento não fecha: mostra o erro no campo e mantém o valor', () => {
    const onClose = vi.fn()
    render(<PickupModal order={order} onClose={onClose} onDone={() => {}} />)
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '300' } })
    fireEvent.click(screen.getByRole('button', { ...H, name: /Confirmar retirada/ }))
    expect(onClose).not.toHaveBeenCalled()
    expect(serviceOrderService.pickUpServiceOrder).not.toHaveBeenCalled()
    expect(screen.getByText('Escolha a forma de pagamento.')).toBeInTheDocument()
    expect(nbsp(screen.getByText('Falta R$ 104,50.').textContent)).toBe('Falta R$ 104,50.')
    expect(screen.getByLabelText('Valor')).toHaveValue('300')
  })

  it('crédito parcelado vai com as parcelas para a API', async () => {
    serviceOrderService.pickUpServiceOrder.mockResolvedValue({})
    render(<PickupModal order={order} onClose={() => {}} onDone={() => {}} />)
    fireEvent.change(screen.getByLabelText('Forma'), { target: { value: 'credito' } })
    fireEvent.change(screen.getByLabelText('Parcelas'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { ...H, name: /Confirmar retirada/ }))
    await waitFor(() => expect(serviceOrderService.pickUpServiceOrder).toHaveBeenCalled())
    expect(serviceOrderService.pickUpServiceOrder).toHaveBeenCalledWith(12, {
      receiveRemainingPayment: true,
      paymentForms: [{ amount: 404.5, forma_pagamento: 'credito', parcelas: 3 }],
      remainingAmount: '404.50',
    })
  })

  it('erro da API mantém o diálogo aberto com a mensagem do servidor', async () => {
    serviceOrderService.pickUpServiceOrder.mockRejectedValue({ response: { data: { error: 'OS já retirada' } } })
    const onClose = vi.fn()
    render(<PickupModal order={{ id: 3, remaining_payment: 0 }} onClose={onClose} onDone={() => {}} />)
    fireEvent.click(screen.getByRole('button', { ...H, name: 'Confirmar retirada' }))
    await waitFor(() => expect(screen.getByRole('alert', H)).toHaveTextContent('OS já retirada'))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('OS paga confirma sem pedir pagamento', async () => {
    serviceOrderService.pickUpServiceOrder.mockResolvedValue({})
    const onDone = vi.fn()
    render(<PickupModal order={{ id: 3, remaining_payment: '0.00' }} onClose={() => {}} onDone={onDone} />)
    fireEvent.click(screen.getByRole('button', { ...H, name: 'Confirmar retirada' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(serviceOrderService.pickUpServiceOrder).toHaveBeenCalledWith(3, null)
  })

  // Round 2: the server computes the remaining from the ledger and refuses a stale
  // figure with 400 + restante_atual. The dialog takes the current figure so the
  // attendant collects what is really owed instead of closing and guessing.
  it('restante mudou depois que a tela abriu: adota o valor do servidor e mantém aberto', async () => {
    serviceOrderService.pickUpServiceOrder.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          error: 'O valor recebido (R$ 404,50) é maior que o restante atual da OS (R$ 354,50). Outro pagamento pode ter sido lançado depois que a tela abriu: confira o restante e tente de novo.',
          restante_atual: 354.5,
        },
      },
    })
    const onClose = vi.fn()
    render(<PickupModal order={order} onClose={onClose} onDone={() => {}} />)
    fireEvent.change(screen.getByLabelText('Forma'), { target: { value: 'pix' } })
    fireEvent.click(screen.getByRole('button', { ...H, name: /Confirmar retirada/ }))
    await waitFor(() => expect(screen.getByRole('alert', H)).toHaveTextContent('restante atual da OS'))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Valor')).toHaveValue('354,50')
    expect(nbsp(screen.getByRole('button', { ...H, name: /Confirmar retirada/ }).textContent)).toBe(
      'Confirmar retirada e receber R$ 354,50'
    )

    serviceOrderService.pickUpServiceOrder.mockResolvedValueOnce({})
    fireEvent.change(screen.getByLabelText('Forma'), { target: { value: 'pix' } })
    fireEvent.click(screen.getByRole('button', { ...H, name: /Confirmar retirada/ }))
    await waitFor(() => expect(serviceOrderService.pickUpServiceOrder).toHaveBeenCalledTimes(2))
    expect(serviceOrderService.pickUpServiceOrder).toHaveBeenLastCalledWith(12, {
      receiveRemainingPayment: true,
      paymentForms: [{ amount: 354.5, forma_pagamento: 'pix' }],
      remainingAmount: 354.5,
    })
  })
})
