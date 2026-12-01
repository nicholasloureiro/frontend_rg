import { describe, it, expect } from 'vitest'
import { initialPickupForms, pickupSummary, validatePickup } from '../pickupPayment'

describe('initialPickupForms', () => {
  it('a primeira linha já vem com o restante', () => {
    expect(initialPickupForms('404.50')).toEqual([{ amount: '404,50', forma_pagamento: '' }])
    expect(initialPickupForms(1234.5)).toEqual([{ amount: '1.234,50', forma_pagamento: '' }])
  })

  it('sem restante a linha fica vazia', () => {
    expect(initialPickupForms(0)).toEqual([{ amount: '', forma_pagamento: '' }])
    expect(initialPickupForms(null)).toEqual([{ amount: '', forma_pagamento: '' }])
  })
})

describe('pickupSummary', () => {
  it('mostra quanto falta enquanto se digita', () => {
    const s = pickupSummary([{ amount: '304,50' }, { amount: '' }], '404.50')
    expect(s).toEqual({ remaining: 404.5, informed: 304.5, missing: 100, over: 0 })
  })

  it('valor acima do restante aparece como excesso', () => {
    expect(pickupSummary([{ amount: '410' }], 404.5)).toMatchObject({ missing: 0, over: 5.5 })
  })

  it('aceita os formatos que as pessoas digitam', () => {
    expect(pickupSummary([{ amount: '150' }, { amount: 'R$ 1.234,56' }], 0).informed).toBe(1384.56)
  })
})

describe('validatePickup', () => {
  it('conta fechada com forma escolhida passa e devolve os pagamentos', () => {
    const r = validatePickup(
      [
        { amount: '200,25', forma_pagamento: 'dinheiro' },
        { amount: '204,25', forma_pagamento: 'debito' },
      ],
      '404.50'
    )
    expect(r.ok).toBe(true)
    expect(r.payments).toEqual([
      { amount: 200.25, forma_pagamento: 'dinheiro' },
      { amount: 204.25, forma_pagamento: 'debito' },
    ])
  })

  it('linha sem forma de pagamento mostra o erro na linha', () => {
    const r = validatePickup([{ amount: '404,50', forma_pagamento: '' }], 404.5)
    expect(r.ok).toBe(false)
    expect(r.errors.rows[0]).toEqual({ forma_pagamento: 'Escolha a forma de pagamento.' })
  })

  it('linha sem valor mostra o erro na linha', () => {
    const r = validatePickup(
      [
        { amount: '404,50', forma_pagamento: 'pix' },
        { amount: '', forma_pagamento: 'dinheiro' },
      ],
      404.5
    )
    expect(r.errors.rows[1]).toEqual({ amount: 'Informe o valor.' })
  })

  it('total diferente do restante diz quanto falta ou sobra', () => {
    // Intl puts a no-break space after "R$".
    const total = (forms) => validatePickup(forms, 404.5).errors.total.replace(/\u00a0/g, ' ')
    expect(total([{ amount: '304,50', forma_pagamento: 'pix' }])).toBe('Faltam R$ 100,00 para fechar o restante.')
    expect(total([{ amount: '410', forma_pagamento: 'pix' }])).toBe('O valor informado passa R$ 5,50 do restante.')
  })

  it('linha totalmente vazia (2ª forma não usada) é ignorada', () => {
    const r = validatePickup(
      [
        { amount: '404,50', forma_pagamento: 'pix' },
        { amount: '', forma_pagamento: '' },
      ],
      404.5
    )
    expect(r.ok).toBe(true)
    expect(r.payments).toHaveLength(1)
  })

  it('diferença de centavo por arredondamento não bloqueia', () => {
    expect(validatePickup([{ amount: '404,50', forma_pagamento: 'pix' }], 404.504).ok).toBe(true)
  })
})
