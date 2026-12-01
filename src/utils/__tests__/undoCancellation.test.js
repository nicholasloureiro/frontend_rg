import { describe, it, expect } from 'vitest'
import { UNDO_TARGETS, undoConsequences, usedCancellationVoucher } from '../undoCancellation'

const cancelled = (overrides = {}) => ({
  id: 58,
  total_value: 404.5,
  total_value_original: 809,
  multa_cancelamento: 404.5,
  data_cancelamento: '2026-11-28',
  vouchers: [
    {
      code: 'VCABCD1234',
      relacao: 'GERADO',
      amount: 0,
      used: 0,
      balance: 0,
      status: 'ATIVO',
      usages: [],
    },
  ],
  ordem_servico: { pagamento: { payment_details: [] } },
  ...overrides,
})

describe('UNDO_TARGETS', () => {
  it('oferece as fases do fluxo, na ordem, sem CANCELADA nem RECUSADA', () => {
    expect(UNDO_TARGETS.map((t) => t.value)).toEqual([
      'PENDENTE',
      'EM_PRODUCAO',
      'AGUARDANDO_RETIRADA',
      'AGUARDANDO_DEVOLUCAO',
      'FINALIZADO',
    ])
    expect(UNDO_TARGETS[0].label).toBe('Pendente')
  })
})

describe('undoConsequences', () => {
  it('diz que o voucher é anulado e o total volta ao valor de venda', () => {
    const order = cancelled({
      vouchers: [{ code: 'VCABCD1234', relacao: 'GERADO', amount: 404.5, used: 0, balance: 404.5, status: 'ATIVO', usages: [] }],
    })
    expect(undoConsequences(order)).toEqual([
      'O voucher VCABCD1234 (R$ 404,50) gerado no cancelamento será anulado.',
      'O valor total volta para R$ 809,00 e a multa de R$ 404,50 deixa de existir.',
    ])
  })

  it('sem voucher gerado não fala de voucher', () => {
    const lines = undoConsequences(cancelled({ vouchers: [], multa_cancelamento: 0 }))
    expect(lines).toEqual(['O valor total volta para R$ 809,00.'])
  })

  it('avisa que o estorno continua lançado', () => {
    const order = cancelled({
      vouchers: [],
      multa_cancelamento: 0,
      ordem_servico: {
        pagamento: { payment_details: [{ tipo: 'estorno', amount: -100, forma_pagamento: 'pix' }] },
      },
    })
    expect(undoConsequences(order)).toContain(
      'O estorno de R$ 100,00 continua no histórico de pagamentos; acerte-o à parte se for o caso.'
    )
  })

  it('voucher usado em outra OS não pode ser anulado (o servidor recusa)', () => {
    const order = cancelled({
      vouchers: [
        {
          code: 'VCUSADO001',
          relacao: 'GERADO',
          amount: 300,
          used: 120,
          balance: 180,
          status: 'ATIVO',
          usages: [{ order_id: 77, amount: 120 }],
        },
        { code: 'VCOUTRO', relacao: 'UTILIZADO', amount: 50, used: 50, balance: 0, usages: [{ order_id: 58, amount: 50 }] },
      ],
    })
    expect(usedCancellationVoucher(order)).toEqual({ code: 'VCUSADO001', orders: [77] })
  })

  it('voucher só gerado e não usado não bloqueia', () => {
    expect(usedCancellationVoucher(cancelled())).toBeNull()
    expect(usedCancellationVoucher(undefined)).toBeNull()
  })
})
