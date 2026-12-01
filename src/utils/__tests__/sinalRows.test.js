import { describe, it, expect } from 'vitest'
import { sinalRowsFromOrder, sinalRowsToForms } from '../sinalRows'

const ledgerOrder = (details, pagoTotal) => ({
  advance_payment: '999.00',
  ordem_servico: { pagamento: { pago_total: pagoTotal, payment_details: details } },
})

describe('sinalRowsFromOrder', () => {
  it('com livro: cada sinal em dinheiro vira uma linha que guarda id e data', () => {
    const order = ledgerOrder(
      [
        { id: 'a1', tipo: 'sinal', amount: 100, forma_pagamento: 'pix', data: '2026-11-01T10:00:00-03:00' },
        { id: 'a2', tipo: 'sinal', amount: 50, forma_pagamento: 'credito', parcelas: 3, data: '2026-11-02T00:00:00-03:00' },
      ],
      150
    )
    const { rows, otherPaid } = sinalRowsFromOrder(order)
    expect(rows).toEqual([
      expect.objectContaining({ valor: '100,00', forma: 'pix', parcelas: 1, id: 'a1', data: '2026-11-01T10:00:00-03:00' }),
      expect.objectContaining({ valor: '50,00', forma: 'credito', parcelas: 3, id: 'a2', data: '2026-11-02T00:00:00-03:00' }),
    ])
    expect(otherPaid).toBe(0)
  })

  it('com livro: restante, parcial e voucher ficam fora das linhas e contam como já pago', () => {
    const order = ledgerOrder(
      [
        { id: 's', tipo: 'sinal', amount: 100, forma_pagamento: 'pix' },
        { id: 'v', tipo: 'sinal', amount: 30, forma_pagamento: 'voucher', voucher_id: 4 },
        { id: 'r', tipo: 'restante', amount: 200, forma_pagamento: 'dinheiro' },
      ],
      330
    )
    const { rows, otherPaid } = sinalRowsFromOrder(order)
    expect(rows.map((r) => r.id)).toEqual(['s'])
    expect(otherPaid).toBe(230)
  })

  it('com livro sem sinal em dinheiro: começa com uma linha vazia', () => {
    const order = ledgerOrder([{ id: 'r', tipo: 'restante', amount: 80, forma_pagamento: 'pix' }], 80)
    const { rows, otherPaid } = sinalRowsFromOrder(order)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toEqual(expect.objectContaining({ valor: '', forma: '' }))
    expect(rows[0].id).toBeUndefined()
    expect(otherPaid).toBe(80)
  })

  it('sem livro (OS antiga): uma linha com o valor pago, sem id', () => {
    const order = { advance_payment: '120.00', ordem_servico: { pagamento: { sinal: 120, forma_pagamento: 'PIX' } } }
    const { rows, otherPaid } = sinalRowsFromOrder(order)
    expect(rows).toEqual([expect.objectContaining({ valor: '120,00', forma: 'pix' })])
    expect(rows[0].id).toBeUndefined()
    expect(otherPaid).toBe(0)
  })

  it('sem nada pago: uma linha vazia', () => {
    const { rows } = sinalRowsFromOrder({ ordem_servico: { pagamento: {} } })
    expect(rows).toEqual([expect.objectContaining({ valor: '', forma: '' })])
  })
})

describe('sinalRowsToForms', () => {
  it('volta ao formato do payload, com parcelas só no crédito e id/data das linhas carregadas', () => {
    const forms = sinalRowsToForms([
      { valor: '100,00', forma: 'pix', parcelas: 1, id: 'a1', data: '2026-11-01T10:00:00-03:00' },
      { valor: '1.234,50', forma: 'credito', parcelas: 4 },
    ])
    expect(forms).toEqual([
      { amount: '100.00', forma_pagamento: 'pix', id: 'a1', data: '2026-11-01T10:00:00-03:00' },
      { amount: '1234.50', forma_pagamento: 'credito', parcelas: 4 },
    ])
  })

  it('linha vazia continua vazia', () => {
    expect(sinalRowsToForms([{ valor: '', forma: '', parcelas: 1 }])).toEqual([{ amount: '', forma_pagamento: '' }])
  })
})
