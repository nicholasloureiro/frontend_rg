import { describe, it, expect } from 'vitest'
import { orderPrintProps, brandNameLookup } from '../osPrint'
import aluguel from './fixtures/aluguel-completo.json'

describe('brandNameLookup', () => {
  const lookup = brandNameLookup([{ id: 3, description: 'MARCA TRÊS' }])

  it('troca o id da marca pelo nome', () => {
    expect(lookup('3')).toBe('Marca Três')
    expect(lookup(3)).toBe('Marca Três')
  })

  it('sem marca ou marca desconhecida não imprime nada', () => {
    expect(lookup('')).toBe('')
    expect(lookup(99)).toBe('')
    expect(brandNameLookup(undefined)(3)).toBe('')
  })
})

describe('orderPrintProps', () => {
  it('monta a OS impressa a partir do detalhe da API', () => {
    const props = orderPrintProps(aluguel, [{ id: 3, description: 'marca três' }])
    expect(props.orderId).toBe(aluguel.id)
    expect(props.form.nome).toBe(aluguel.client.name)
    expect(props.items.length).toBeGreaterThan(0)
    expect(props.brandName('3')).toBe('Marca Três')
    expect(props.refusal).toBeNull()
  })

  it('imprime os pagamentos registrados, não o resumo do formulário', () => {
    const props = orderPrintProps(aluguel, [])
    expect(props.payments).toHaveLength(1)
    expect(props.payments[0].amount).toBe(150)
  })

  it('OS recusada leva motivo e justificativa', () => {
    const recusada = {
      ...aluguel,
      data_recusa: '2026-12-01',
      justification_reason: 'Desistência',
      justification_refusal: 'cliente viajou',
    }
    expect(orderPrintProps(recusada, []).refusal).toEqual({
      reason: 'Desistência',
      justification: 'cliente viajou',
    })
  })
})

describe('orderPrintProps — contrato', () => {
  it('imprime o contrato da própria OS (a versão em que foi assinada)', () => {
    const contrato = { id: 3, version: 2, title: 'CONTRATO DE LOCAÇÃO', clauses: [{ titulo: 'CLÁUSULA 1a', texto: 'x' }], declarations: [] }
    expect(orderPrintProps({ ...aluguel, contrato }, []).contract).toBe(contrato)
  })

  it('sem contrato no detalhe fica null (quem imprime busca o atual)', () => {
    expect(orderPrintProps({ ...aluguel, contrato: undefined }, []).contract).toBeNull()
  })
})
