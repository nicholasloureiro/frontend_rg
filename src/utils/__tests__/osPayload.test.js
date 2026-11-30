import { describe, it, expect } from 'vitest'
import { buildServiceOrderPayload } from '../osPayload'

const baseForm = {
  nome: 'Fulano',
  telefone: '+5534999998888',
  email: 'f@exemplo.com',
  cpf: '529.982.247-25',
  isInfant: false,
  cep: '38400-000',
  rua: 'Rua A',
  numero: '10',
  bairro: 'Centro',
  complemento: '',
  cidade: 'Uberlândia',
  incluirPaleto: true,
  paletoNumero: '50',
  paletoCor: 'Preto',
  paletoManga: '60',
  paletoMarca: '3',
  paletoAjuste: false,
  paletoAjusteValor: '2',
  paletoExtras: '',
  incluirCamisa: false,
  incluirCalca: false,
  gravata: true,
  gravataCor: 'Azul',
  gravataDescricao: 'lisa',
  dataPedido: '2026-11-30',
  dataEvento: '2026-12-12',
  dataRetirada: '2026-12-10',
  dataProva: '',
  dataDevolucao: '2026-12-15',
  ocasiao: 'NOIVO',
  tipoPagamento: 'Aluguel',
  total: '150',
  restante: '100.00',
  isPartnership: false,
  partnershipType: '',
}

const sinalForms = [
  { amount: '30.00', forma_pagamento: 'pix' },
  { amount: '20', forma_pagamento: 'dinheiro' },
]

describe('buildServiceOrderPayload — dinheiro', () => {
  it.each([[true], [false]])(
    'não divide valores por 100 (draft=%s): "150" continua 150',
    (draft) => {
      const p = buildServiceOrderPayload(baseForm, { sinalForms, draft })
      expect(p.ordem_servico.pagamento.total).toBe(150)
      expect(p.ordem_servico.pagamento.restante).toBe(100)
      expect(p.ordem_servico.pagamento.sinal.total).toBe(50)
      expect(p.ordem_servico.pagamento.sinal.pagamentos).toEqual([
        { amount: 30, forma_pagamento: 'pix' },
        { amount: 20, forma_pagamento: 'dinheiro' },
      ])
    },
  )

  it('aceita valores formatados em pt-BR', () => {
    const p = buildServiceOrderPayload(
      { ...baseForm, total: 'R$ 1.234,56' },
      { sinalForms: [{ amount: '1.000,00', forma_pagamento: '' }] },
    )
    expect(p.ordem_servico.pagamento.total).toBe(1234.56)
    expect(p.ordem_servico.pagamento.sinal.pagamentos[0]).toEqual({
      amount: 1000,
      forma_pagamento: null,
    })
  })
})

describe('buildServiceOrderPayload — rascunho x finalização', () => {
  it('rascunho omite datas vazias para não apagar o que já está salvo', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms, draft: true })
    expect(p.ordem_servico.data_prova).toBeUndefined()
    expect(p.ordem_servico.data_pedido).toBe('2026-11-30')
  })

  it('finalização envia as datas como estão', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms })
    expect(p.ordem_servico.data_prova).toBe('')
    expect(p.ordem_servico.modalidade).toBe('Aluguel')
  })
})

describe('buildServiceOrderPayload — cliente', () => {
  it('envia CPF só com dígitos e telefone sem máscara', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms })
    expect(p.cliente.cpf).toBe('52998224725')
    expect(p.cliente.contatos).toEqual([{ tipo: 'telefone', valor: '5534999998888' }])
    expect(p.cliente.is_infant).toBe(false)
  })

  it('criança vai com CPF nulo', () => {
    const p = buildServiceOrderPayload({ ...baseForm, isInfant: true }, { sinalForms })
    expect(p.cliente.cpf).toBeNull()
    expect(p.cliente.is_infant).toBe(true)
  })

  it('telefone apagado (undefined do PhoneInput) não quebra', () => {
    const p = buildServiceOrderPayload({ ...baseForm, telefone: undefined }, { sinalForms })
    expect(p.cliente.contatos[0].valor).toBe('')
  })
})

describe('buildServiceOrderPayload — itens', () => {
  it('só envia itens incluídos e marca os vendidos', () => {
    const p = buildServiceOrderPayload(baseForm, {
      sinalForms,
      itensVendidos: ['paleto'],
    })
    expect(p.ordem_servico.itens).toHaveLength(1)
    expect(p.ordem_servico.itens[0]).toMatchObject({
      tipo: 'paleto',
      numero: '50',
      cor: 'Preto',
      manga: '60',
      marca: '3',
      ajuste: '',
      venda: true,
    })
  })

  it('envia o ajuste do paletó só quando marcado', () => {
    const p = buildServiceOrderPayload({ ...baseForm, paletoAjuste: true }, { sinalForms })
    expect(p.ordem_servico.itens[0].ajuste).toBe('2')
  })

  it('envia acessórios marcados', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms })
    expect(p.ordem_servico.acessorios).toEqual([
      { tipo: 'gravata', cor: 'Azul', descricao: 'lisa', venda: false },
    ])
  })
})

describe('buildServiceOrderPayload — nenhum campo de item é obrigatório', () => {
  const vazio = {
    ...baseForm,
    incluirPaleto: true,
    paletoNumero: '',
    paletoCor: '',
    paletoManga: '',
    paletoMarca: '',
    paletoAjuste: false,
    paletoExtras: '',
    incluirCamisa: true,
    incluirCalca: true,
    gravata: false,
  }

  it('descarta paletó, camisa e calça marcados mas sem nenhum dado', () => {
    const p = buildServiceOrderPayload(vazio, { sinalForms })
    expect(p.ordem_servico.itens).toEqual([])
  })

  it('mantém item com qualquer campo preenchido', () => {
    const p = buildServiceOrderPayload(
      { ...vazio, camisaCor: 'Branca', calcaExtras: 'barra italiana' },
      { sinalForms },
    )
    expect(p.ordem_servico.itens.map((i) => i.tipo)).toEqual(['camisa', 'calca'])
  })

  it('ajuste desmarcado não conta como dado', () => {
    const p = buildServiceOrderPayload(
      { ...vazio, incluirCamisa: false, incluirCalca: false, paletoAjusteValor: '3' },
      { sinalForms },
    )
    expect(p.ordem_servico.itens).toEqual([])
  })

  it('mantém paletó, camisa e calça vazios quando marcados como vendidos', () => {
    // Sem isso, "Aluguel + Venda" com só a camisa vendida salvava a OS sem item vendido.
    const p = buildServiceOrderPayload(
      { ...vazio, tipoPagamento: 'Aluguel + Venda' },
      { sinalForms, itensVendidos: ['camisa'] },
    )
    expect(p.ordem_servico.itens).toEqual([
      {
        tipo: 'camisa',
        numero: undefined,
        cor: undefined,
        manga: undefined,
        marca: undefined,
        extras: undefined,
        venda: true,
      },
    ])
  })

  it('mantém acessório marcado mesmo sem detalhes (a marcação já é a informação)', () => {
    const p = buildServiceOrderPayload(
      { ...vazio, incluirPaleto: false, incluirCamisa: false, incluirCalca: false, lenco: true },
      { sinalForms },
    )
    expect(p.ordem_servico.acessorios).toEqual([
      { tipo: 'lenco', cor: undefined, descricao: undefined, venda: false },
    ])
  })
})

describe('buildServiceOrderPayload — descrição e meia', () => {
  it('todo acessório leva descrição livre', () => {
    const p = buildServiceOrderPayload(
      {
        ...baseForm,
        incluirPaleto: false,
        gravata: false,
        suspensorio: true,
        suspensorioCor: 'Preto',
        suspensorioDescricao: 'clip',
        passante: true,
        passanteCor: 'Preto',
        passanteExtensor: true,
        passanteDescricao: 'cetim',
        lenco: true,
        lencoCor: 'Vinho',
        lencoDescricao: 'bordado',
        cinto: true,
        cintoCor: 'Marrom',
        cintoComprimento: '90',
        cintoMarca: '2',
        cintoDescricao: 'fivela prata',
      },
      { sinalForms },
    )
    const porTipo = Object.fromEntries(p.ordem_servico.acessorios.map((a) => [a.tipo, a]))
    expect(porTipo.suspensorio.descricao).toBe('clip')
    expect(porTipo.passante).toMatchObject({ descricao: 'cetim', extensor: true })
    expect(porTipo.lenco.descricao).toBe('bordado')
    expect(porTipo.cinto).toMatchObject({
      descricao: 'fivela prata',
      numero: '90',
      marca: '2',
    })
  })

  it('envia meia com cor e descrição', () => {
    const p = buildServiceOrderPayload(
      {
        ...baseForm,
        incluirPaleto: false,
        gravata: false,
        meia: true,
        meiaCor: 'Preto',
        meiaDescricao: 'social',
      },
      { sinalForms, itensVendidos: ['meia'] },
    )
    expect(p.ordem_servico.acessorios).toEqual([
      { tipo: 'meia', cor: 'Preto', descricao: 'social', venda: true },
    ])
  })
})
