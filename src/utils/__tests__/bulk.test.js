import { describe, it, expect } from 'vitest'
import { runBulk, splitPickupEligible, bulkSummary } from '../bulk'

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms))

describe('runBulk', () => {
  it('separa concluídas e falhas, na ordem dos ids', async () => {
    const result = await runBulk([1, 2, 3, 4], async (id) => {
      await tick(5 - id)
      if (id % 2 === 0) throw new Error(`falhou ${id}`)
    })
    expect(result.ok).toEqual([1, 3])
    expect(result.failed.map((f) => f.id)).toEqual([2, 4])
    expect(result.failed[0].error.message).toBe('falhou 2')
  })

  it('nunca roda mais que a concorrência pedida', async () => {
    let running = 0
    let peak = 0
    await runBulk(
      [1, 2, 3, 4, 5, 6, 7],
      async () => {
        running += 1
        peak = Math.max(peak, running)
        await tick(2)
        running -= 1
      },
      { concurrency: 3 }
    )
    expect(peak).toBe(3)
  })

  it('concorrência padrão é 3', async () => {
    let running = 0
    let peak = 0
    await runBulk([1, 2, 3, 4, 5], async () => {
      running += 1
      peak = Math.max(peak, running)
      await tick(1)
      running -= 1
    })
    expect(peak).toBe(3)
  })

  it('lista vazia não chama nada', async () => {
    let calls = 0
    expect(await runBulk([], async () => calls++)).toEqual({ ok: [], failed: [] })
    expect(calls).toBe(0)
  })

  it('erro síncrono também conta como falha', async () => {
    const result = await runBulk([9], () => {
      throw new Error('x')
    })
    expect(result.failed.map((f) => f.id)).toEqual([9])
  })
})

describe('splitPickupEligible', () => {
  it('só as quitadas podem ser retiradas em lote', () => {
    const orders = [
      { id: 1, remaining_payment: '0.00' },
      { id: 2, remaining_payment: '50.00' },
      { id: 3, remaining_payment: -10 },
      { id: 4, remaining_payment: 0.01 },
    ]
    const { eligible, skipped } = splitPickupEligible(orders)
    expect(eligible.map((o) => o.id)).toEqual([1, 3])
    expect(skipped.map((o) => o.id)).toEqual([2, 4])
  })
})

describe('bulkSummary', () => {
  it('tudo certo vira um aviso curto', () => {
    expect(bulkSummary({ ok: [1, 2], failed: [] })).toEqual({
      icon: 'success',
      title: '2 concluídas / 0 falharam',
      text: '',
    })
  })

  it('falhas listam os números das OS', () => {
    const s = bulkSummary({ ok: [1], failed: [{ id: 7 }, { id: 9 }] })
    expect(s.icon).toBe('warning')
    expect(s.title).toBe('1 concluídas / 2 falharam')
    expect(s.text).toBe('Não deu certo: OS #7, OS #9.')
  })

  it('pode juntar as OS puladas', () => {
    const s = bulkSummary({ ok: [1], failed: [] }, { skipped: [{ id: 4 }] })
    expect(s.icon).toBe('info')
    expect(s.text).toBe('Puladas (têm saldo a receber): OS #4 — abra individualmente para receber o restante.')
  })
})
