import { describe, it, expect, vi, beforeEach } from 'vitest'

const get = vi.hoisted(() => vi.fn())
vi.mock('../api', () => ({ default: { get } }))

import { supportsOrderSearch, resetCapabilityProbes } from '../backendCapabilities'

const httpError = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } })

describe('supportsOrderSearch', () => {
  beforeEach(() => {
    get.mockReset()
    resetCapabilityProbes()
  })

  it('servidor antigo (404) desliga a busca e não pergunta de novo', async () => {
    get.mockRejectedValue(httpError(404))
    expect(await supportsOrderSearch()).toBe(false)
    expect(await supportsOrderSearch()).toBe(false)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('servidor novo responde e a busca fica ligada', async () => {
    get.mockResolvedValue({ data: { results: [] } })
    expect(await supportsOrderSearch()).toBe(true)
    expect(get).toHaveBeenCalledWith('/api/v1/service-orders/search/', expect.anything())
  })

  it('falha de rede esconde agora mas tenta de novo depois', async () => {
    get.mockRejectedValueOnce(new Error('Network Error'))
    expect(await supportsOrderSearch()).toBe(false)
    get.mockResolvedValueOnce({ data: [] })
    expect(await supportsOrderSearch()).toBe(true)
    expect(get).toHaveBeenCalledTimes(2)
  })
})
