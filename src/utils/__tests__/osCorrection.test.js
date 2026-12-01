import { describe, it, expect } from 'vitest'
import { validateCorrection, correctionPayload } from '../osCorrection'

const cliente = {
  nome: 'Maria Souza',
  telefone: '+5534999998888',
  cpf: '52998224725',
  isInfant: false,
}

// OS vinda da Triagem: sem datas e com total zero.
const triagem = {
  ...cliente,
  dataPedido: '2026-11-20',
  dataEvento: '',
  dataRetirada: '',
  dataDevolucao: '',
  tipoPagamento: 'Aluguel',
  total: '',
}

// OS #30 da revisão: retirada depois do evento, gravada antes da regra.
const legado = {
  ...cliente,
  dataPedido: '2026-08-01',
  dataEvento: '2026-09-10',
  dataRetirada: '2026-09-12',
  dataDevolucao: '2026-09-15',
  tipoPagamento: 'Aluguel',
  total: '809',
}

describe('validateCorrection — só a etapa que o atendente abriu', () => {
  it('corrigir o nome numa OS da Triagem não cobra datas nem total', () => {
    expect(validateCorrection(triagem, { visited: [0], draft: true })).toBeNull()
  })

  it('corrigir itens numa OS finalizada não reclama da data antiga', () => {
    expect(validateCorrection(legado, { visited: [1, 2, 3], closed: true })).toBeNull()
  })

  it('OS recusada com total zero pode ter o cliente corrigido', () => {
    expect(validateCorrection({ ...legado, total: '0' }, { visited: [0], closed: true })).toBeNull()
  })

  it('a etapa Cliente continua exigindo nome, telefone e CPF válido', () => {
    const result = validateCorrection({ ...triagem, nome: ' ' }, { visited: [0], draft: true })
    expect(result).toEqual({ step: 0, errors: { nome: 'Nome é obrigatório' } })
  })

  it('a etapa Pagamento só é validada se foi aberta', () => {
    expect(validateCorrection(triagem, { visited: [0, 1], draft: false })).toBeNull()
    expect(validateCorrection(legado, { visited: [5] })).toEqual({
      step: 5,
      errors: { dataRetirada: 'A data de retirada não pode ser maior que a data do evento' },
    })
  })

  it('no rascunho o Pagamento não exige datas nem total (o servidor salva parcial)', () => {
    expect(validateCorrection(triagem, { visited: [5], draft: true })).toBeNull()
  })

  it('em OS fechada as datas antigas não travam, mas o total zero sem parceria sim (o servidor recusa)', () => {
    expect(validateCorrection(legado, { visited: [5], closed: true })).toBeNull()
    const result = validateCorrection({ ...legado, total: '0' }, { visited: [5], closed: true })
    expect(result).toEqual({ step: 5, errors: { total: 'Total deve ser maior que zero' } })
  })

  it('sinal acima do total continua bloqueando mesmo no rascunho', () => {
    const result = validateCorrection(
      { ...triagem, total: '100' },
      { visited: [5], draft: true, sinalForms: [{ amount: '150', forma_pagamento: 'pix' }] }
    )
    expect(result).toEqual({ step: 5, errors: { sinal: 'Soma dos sinais não pode exceder o total' } })
  })

  it('erros extras da etapa (linhas de pagamento) entram no resultado', () => {
    const result = validateCorrection(legado, {
      visited: [5],
      closed: true,
      extraErrors: { 5: { sinalRows: 'Confira as formas de pagamento do sinal.' } },
    })
    expect(result).toEqual({ step: 5, errors: { sinalRows: 'Confira as formas de pagamento do sinal.' } })
  })
})

describe('correctionPayload — sem Pagamento aberto, o pagamento não vai', () => {
  const payload = () => ({
    ordem_servico: { data_pedido: '2026-08-01', itens: [], pagamento: { total: 0, sinal: {} } },
    cliente: { nome: 'X' },
  })

  it('correção de cliente ou itens não manda pagamento (total zero legado não trava)', () => {
    const out = correctionPayload(payload(), [0, 1])
    expect(out.ordem_servico).not.toHaveProperty('pagamento')
    expect(out.ordem_servico.itens).toEqual([])
    expect(out.cliente).toEqual({ nome: 'X' })
  })

  it('com a etapa Pagamento aberta o pagamento vai inteiro', () => {
    expect(correctionPayload(payload(), [1, 5]).ordem_servico.pagamento).toEqual({ total: 0, sinal: {} })
  })

  it('não altera o objeto recebido', () => {
    const original = payload()
    correctionPayload(original, [0])
    expect(original.ordem_servico).toHaveProperty('pagamento')
  })
})
