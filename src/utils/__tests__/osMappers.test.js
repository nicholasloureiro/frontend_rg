import { describe, it, expect } from 'vitest'
import { orderToForm, buildOsPayload } from '../osMappers'
import aluguelCompleto from './fixtures/aluguel-completo.json'
import venda from './fixtures/venda.json'
import aluguelVenda from './fixtures/aluguel-venda.json'
import colete from './fixtures/colete.json'
import crianca from './fixtures/crianca.json'
import rascunho from './fixtures/rascunho.json'

// Characterization: these expectations pin what OrdemServico.jsx did before
// the loader and the two payload builders were extracted. Quirks are kept on
// purpose (see comments); changing them is a separate, visible decision.

const payloadFor = (order, opts = {}) => {
  const form = orderToForm(order)
  return buildOsPayload({ form, sinalForms: form.sinalForms, ...opts })
}

describe('orderToForm — aluguel com todos os itens', () => {
  it('preenche cliente, peças, acessórios e pagamento', () => {
    expect(orderToForm(aluguelCompleto)).toEqual({
      nome: 'joão da silva',
      telefone: '+5534999998888',
      email: 'joao@exemplo.com',
      cpf: '52998224725',
      isInfant: false,
      cep: '38400000',
      rua: 'rua das flores',
      numero: '100',
      bairro: 'centro',
      complemento: 'apto 2',
      cidade: 'Uberlândia',
      itensVendidos: [],
      incluirPaleto: true,
      paletoNumero: '50',
      paletoCor: 'Preto',
      paletoManga: '62',
      paletoMarca: '3',
      paletoAjuste: true,
      paletoAjusteValor: '2',
      paletoExtras: 'lapela de cetim',
      incluirCamisa: true,
      camisaNumero: '3',
      camisaCor: 'Branca',
      camisaManga: '64',
      camisaMarca: '5',
      camisaExtras: '',
      incluirCalca: true,
      calcaNumero: '44',
      calcaCor: 'Preto',
      calcaCintura: '88',
      calcaPerna: '104',
      calcaMarca: '3',
      calcaAjusteCos: true,
      calcaAjusteComprimento: false,
      calcaAjusteCosValor: '2',
      calcaAjusteComprimentoValor: '',
      calcaExtras: 'barra italiana',
      suspensorio: true,
      suspensorioCor: 'Preto',
      suspensorioDescricao: 'clip',
      passante: true,
      passanteCor: 'Vinho',
      passanteExtensor: true,
      passanteDescricao: 'cetim',
      lenco: true,
      lencoCor: 'Vinho',
      lencoDescricao: '',
      gravata: true,
      gravataDescricao: 'lisa',
      gravataCor: 'Vinho',
      cinto: true,
      cintoCor: 'Preto',
      cintoComprimento: '90',
      cintoMarca: '2',
      cintoDescricao: 'fivela prata',
      sapato: true,
      sapatoDescricao: 'verniz',
      sapatoCor: 'Preto',
      sapatoNumero: '41',
      sapatoMarca: '6',
      meia: true,
      meiaCor: 'Preto',
      meiaDescricao: 'social',
      colete: false,
      coleteNumero: '',
      coleteCor: '',
      coleteDescricao: '',
      dataPedido: '2026-11-20',
      dataEvento: '2026-12-12',
      ocasiao: 'NOIVO',
      tipoPagamento: 'Aluguel',
      formaPagamento: 'pix',
      total: '450',
      sinal: '150',
      sinalForms: [{ amount: '150', forma_pagamento: 'pix' }],
      restante: '300',
      dataRetirada: '2026-12-10',
      dataProva: '2026-12-01',
      dataDevolucao: '2026-12-15',
      isPartnership: false,
      partnershipType: '',
    })
  })
})

describe('buildOsPayload — aluguel com todos os itens', () => {
  it('finalização envia peças, acessórios, pagamento e cliente', () => {
    expect(payloadFor(aluguelCompleto)).toEqual({
      ordem_servico: {
        data_pedido: '2026-11-20',
        data_evento: '2026-12-12',
        data_retirada: '2026-12-10',
        data_prova: '2026-12-01',
        data_devolucao: '2026-12-15',
        ocasiao: 'NOIVO',
        modalidade: 'Aluguel',
        is_partnership: false,
        partnership_type: '',
        itens: [
          {
            tipo: 'paleto',
            numero: '50',
            cor: 'Preto',
            manga: '62',
            marca: '3',
            ajuste: '2',
            extras: 'lapela de cetim',
            venda: false,
          },
          {
            tipo: 'camisa',
            numero: '3',
            cor: 'Branca',
            manga: '64',
            marca: '5',
            extras: '',
            venda: false,
          },
          {
            tipo: 'calca',
            numero: '44',
            cor: 'Preto',
            cintura: '88',
            perna: '104',
            marca: '3',
            ajuste_cintura: '2',
            ajuste_comprimento: '',
            extras: 'barra italiana',
            venda: false,
          },
        ],
        acessorios: [
          { tipo: 'suspensorio', cor: 'Preto', descricao: 'clip', venda: false },
          { tipo: 'passante', cor: 'Vinho', extensor: true, descricao: 'cetim', venda: false },
          { tipo: 'lenco', cor: 'Vinho', descricao: '', venda: false },
          { tipo: 'gravata', cor: 'Vinho', descricao: 'lisa', venda: false },
          {
            tipo: 'cinto',
            cor: 'Preto',
            numero: '90',
            marca: '2',
            descricao: 'fivela prata',
            venda: false,
          },
          {
            tipo: 'sapato',
            cor: 'Preto',
            descricao: 'verniz',
            marca: '6',
            numero: '41',
            venda: false,
          },
          { tipo: 'meia', cor: 'Preto', descricao: 'social', venda: false },
        ],
        pagamento: {
          total: 450,
          sinal: { total: 150, pagamentos: [{ amount: 150, forma_pagamento: 'pix' }] },
          restante: 300,
        },
      },
      cliente: {
        nome: 'joão da silva',
        cpf: '52998224725',
        is_infant: false,
        email: 'joao@exemplo.com',
        contatos: [{ tipo: 'telefone', valor: '5534999998888' }],
        enderecos: [
          {
            cep: '38400000',
            rua: 'rua das flores',
            numero: '100',
            bairro: 'centro',
            complemento: 'apto 2',
            cidade: 'Uberlândia',
          },
        ],
      },
    })
  })

  it('rascunho manda o mesmo conteúdo e só esconde cabeçalhos vazios', () => {
    const draft = payloadFor(aluguelCompleto, { draft: true })
    const final = payloadFor(aluguelCompleto)
    expect(draft.ordem_servico.itens).toEqual(final.ordem_servico.itens)
    expect(draft.ordem_servico.acessorios).toEqual(final.ordem_servico.acessorios)
    expect(draft.ordem_servico.pagamento).toEqual(final.ordem_servico.pagamento)
    expect(draft.cliente).toEqual(final.cliente)
    expect(draft.ordem_servico).toHaveProperty('employee_id', undefined)
  })
})

describe('venda', () => {
  it('marca todas as peças e os acessórios presentes como vendidos ao carregar', () => {
    const form = orderToForm(venda)
    expect(form.itensVendidos).toEqual(['paleto', 'camisa', 'calca', 'gravata'])
    expect(form).toMatchObject({
      telefone: '+5534988887777',
      incluirPaleto: true,
      incluirCamisa: false,
      incluirCalca: false,
      gravata: true,
      dataEvento: '',
      dataDevolucao: '',
      dataProva: null,
      cep: '',
      cidade: '',
      restante: '0',
      tipoPagamento: 'Venda',
    })
  })

  it('envia como vendido só o que está incluído', () => {
    const { itens, acessorios } = payloadFor(venda).ordem_servico
    expect(itens).toEqual([
      {
        tipo: 'paleto',
        numero: '48',
        cor: 'Azul Marinho',
        manga: '60',
        marca: '4',
        ajuste: '',
        extras: '',
        venda: true,
      },
    ])
    expect(acessorios).toEqual([
      { tipo: 'gravata', cor: 'Azul', descricao: 'riscada', venda: true },
    ])
  })
})

describe('aluguel + venda', () => {
  it('carrega como vendidos os tipos com a flag venda', () => {
    const form = orderToForm(aluguelVenda)
    expect(form.itensVendidos).toEqual(['camisa', 'gravata'])
    // Calça sem tamanho volta como null da API.
    expect(form.calcaNumero).toBe('')
    expect(form.calcaAjusteComprimento).toBe(true)
    expect(form.calcaAjusteComprimentoValor).toBe('3')
  })

  it('envia a flag venda por tipo', () => {
    const { itens, acessorios, modalidade } = payloadFor(aluguelVenda).ordem_servico
    expect(modalidade).toBe('Aluguel + Venda')
    expect(itens.map((i) => [i.tipo, i.venda])).toEqual([
      ['paleto', false],
      ['camisa', true],
      ['calca', false],
    ])
    expect(acessorios.map((a) => [a.tipo, a.venda])).toEqual([
      ['lenco', false],
      ['gravata', true],
    ])
  })

  it('aluguel puro nunca manda item vendido, mesmo com a flag ligada', () => {
    const form = { ...orderToForm(aluguelVenda), tipoPagamento: 'Aluguel' }
    const p = buildOsPayload({ form, sinalForms: form.sinalForms })
    expect(p.ordem_servico.itens.some((i) => i.venda)).toBe(false)
    expect(p.ordem_servico.acessorios.some((a) => a.venda)).toBe(false)
  })
})

describe('colete', () => {
  it('é lido de itens (descrição vem em extras)', () => {
    expect(orderToForm(colete)).toMatchObject({
      colete: true,
      coleteNumero: '',
      coleteCor: 'Bege',
      coleteDescricao: 'abotoamento duplo',
      incluirPaleto: false,
      incluirCamisa: false,
      incluirCalca: false,
    })
  })

  it('é gravado em acessórios com descrição', () => {
    const { itens, acessorios } = payloadFor(colete).ordem_servico
    expect(itens).toEqual([])
    expect(acessorios).toEqual([
      { tipo: 'colete', cor: 'Bege', descricao: 'abotoamento duplo', venda: false },
    ])
  })

  it('sinal zero vira uma linha "0" sem forma', () => {
    const form = orderToForm(colete)
    expect(form.sinal).toBe('0')
    expect(form.sinalForms).toEqual([{ amount: '0', forma_pagamento: '' }])
    expect(payloadFor(colete).ordem_servico.pagamento.sinal).toEqual({
      total: 0,
      pagamentos: [{ amount: 0, forma_pagamento: null }],
    })
  })
})

describe('criança', () => {
  it('carrega sem CPF e marcada como criança', () => {
    expect(orderToForm(crianca)).toMatchObject({ cpf: '', isInfant: true })
  })

  it('reconhece o CPF "CRIANCA-" mesmo sem is_infant', () => {
    const order = { ...crianca, client: { ...crianca.client, is_infant: false } }
    expect(orderToForm(order)).toMatchObject({ cpf: '', isInfant: true })
  })

  it('envia CPF nulo', () => {
    expect(payloadFor(crianca).cliente).toMatchObject({ cpf: null, is_infant: true })
  })
})

describe('rascunho vindo da triagem', () => {
  it('carrega campos vazios com os padrões de hoje', () => {
    expect(orderToForm(rascunho)).toMatchObject({
      nome: 'Rafael Triagem',
      email: '',
      cpf: '',
      // Quirk: CPF vazio faz isInfant sair "" (falsy) em vez de false.
      isInfant: '',
      incluirPaleto: false,
      incluirCamisa: false,
      incluirCalca: false,
      itensVendidos: [],
      dataEvento: '',
      dataRetirada: '',
      dataDevolucao: '',
      dataProva: null,
      total: '0',
      sinal: '0',
      restante: '0',
      sinalForms: [{ amount: '0', forma_pagamento: '' }],
    })
  })

  it('rascunho não manda datas vazias nem itens', () => {
    const p = payloadFor(rascunho, { draft: true })
    expect(p.ordem_servico).toEqual({
      data_pedido: '2026-11-30',
      data_evento: undefined,
      data_retirada: undefined,
      data_prova: undefined,
      data_devolucao: undefined,
      ocasiao: 'NOIVO',
      modalidade: 'Aluguel',
      employee_id: undefined,
      is_partnership: false,
      partnership_type: '',
      itens: [],
      acessorios: [],
      pagamento: {
        total: 0,
        sinal: { total: 0, pagamentos: [{ amount: 0, forma_pagamento: null }] },
        restante: 0,
      },
    })
    expect(p.cliente).toMatchObject({ cpf: '', is_infant: false, email: '' })
  })

  it('finalização manda as datas como estão', () => {
    const p = payloadFor(rascunho)
    expect(p.ordem_servico).toMatchObject({
      data_evento: '',
      data_retirada: '',
      data_prova: null,
      data_devolucao: '',
    })
  })
})
