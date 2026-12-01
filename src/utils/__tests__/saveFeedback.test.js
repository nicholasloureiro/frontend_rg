import { describe, it, expect } from 'vitest'
import {
  ITEM_TEXT_LIMITS,
  ACCESSORY_TEXT_LIMITS,
  saveWarnings,
  saveWarningsAlert,
  validationDetailLines,
} from '../saveFeedback'

describe('limites de texto iguais aos do backend', () => {
  it('itens: extras 1000, marca 100, curtos 50', () => {
    expect(ITEM_TEXT_LIMITS).toMatchObject({ extras: 1000, marca: 100, cor: 50, numero: 50 })
  })
  it('acessórios: descrição 1000', () => {
    expect(ACCESSORY_TEXT_LIMITS).toMatchObject({ descricao: 1000, marca: 100, cor: 50 })
  })
})

describe('saveWarnings', () => {
  it('lê os avisos do rascunho', () => {
    const response = {
      success: true,
      message: 'Rascunho salvo com sucesso',
      warnings: [
        { code: 'item_ignorado', message: '1 item(ns) com texto longo demais não foram salvos.' },
        { code: 'cpf_ja_cadastrado', field: 'cpf', message: 'CPF já cadastrado para FULANO.' },
      ],
    }
    expect(saveWarnings(response)).toEqual(response.warnings)
  })

  it('resposta sem avisos, nula ou malformada vira lista vazia', () => {
    expect(saveWarnings({ success: true })).toEqual([])
    expect(saveWarnings(undefined)).toEqual([])
    expect(saveWarnings({ warnings: 'x' })).toEqual([])
    expect(saveWarnings({ warnings: [null, { code: 'a' }, { message: '  ' }] })).toEqual([])
  })
})

describe('saveWarningsAlert', () => {
  it('não diz "salvo" sem ressalva: lista o que não foi gravado', () => {
    const alert = saveWarningsAlert([
      { code: 'item_ignorado', message: '1 item(ns) com texto longo demais não foram salvos.' },
    ])
    expect(alert.icon).toBe('warning')
    expect(alert.title).toBe('Salvo, mas parte não foi gravada')
    expect(alert.html).toContain('<li>1 item(ns) com texto longo demais não foram salvos.</li>')
  })

  it('escapa o texto vindo do servidor', () => {
    const alert = saveWarningsAlert([{ code: 'x', message: '<b>CPF</b> & cia' }])
    expect(alert.html).toContain('&lt;b&gt;CPF&lt;/b&gt; &amp; cia')
  })
})

describe('validationDetailLines', () => {
  const payload = {
    ordem_servico: {
      itens: [
        { tipo: 'paleto', conjunto: 1 },
        { tipo: 'paleto', conjunto: 2 },
      ],
      acessorios: [{ tipo: 'gravata', conjunto: 1 }],
    },
  }

  it('nomeia a peça e o campo do erro 400 "Dados inválidos"', () => {
    const error = {
      response: {
        status: 400,
        data: {
          error: 'Dados inválidos',
          details: {
            ordem_servico: {
              itens: [{}, { extras: ['Use no máximo 1000 caracteres.'] }],
              acessorios: [{ descricao: ['Use no máximo 1000 caracteres.'] }],
            },
          },
        },
      },
    }
    expect(validationDetailLines(error, payload)).toEqual([
      'Paletó 2 — Extras: Use no máximo 1000 caracteres.',
      'Gravata — Descrição: Use no máximo 1000 caracteres.',
    ])
  })

  it('erros fora dos itens saem com o nome do campo', () => {
    const error = {
      response: { data: { error: 'Dados inválidos', details: { cliente: { email: ['Insira um e-mail válido.'] } } } },
    }
    expect(validationDetailLines(error, payload)).toEqual(['E-mail: Insira um e-mail válido.'])
  })

  it('sem details não há linhas', () => {
    expect(validationDetailLines({ response: { data: { error: 'x' } } }, payload)).toEqual([])
    expect(validationDetailLines(undefined)).toEqual([])
  })
})
