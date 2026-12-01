import { describe, it, expect } from 'vitest'
import { orderToForm, orderToItems, buildOsPayload } from '../osMappers'
import { createItem, itemsReducer } from '../osItems'
import aluguelCompleto from './fixtures/aluguel-completo.json'
import venda from './fixtures/venda.json'
import aluguelVenda from './fixtures/aluguel-venda.json'
import colete from './fixtures/colete.json'
import crianca from './fixtures/crianca.json'
import rascunho from './fixtures/rascunho.json'
import doisTernos from './fixtures/dois-ternos.json'

// Characterization: these expectations pin what OrdemServico.jsx did before
// the loader and the two payload builders were extracted (only `conjunto` was
// added to suit pieces when items became a list). Quirks are kept on purpose
// (see comments); changing them is a separate, visible decision.

const payloadFor = (order, opts = {}) => {
  const form = orderToForm(order)
  return buildOsPayload({ form, items: orderToItems(order), sinalForms: form.sinalForms, ...opts })
}

describe('orderToForm — aluguel com todos os itens', () => {
  it('preenche cliente, datas e pagamento', () => {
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
      eventId: 8,
      eventName: 'Casamento Silva',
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
        event_id: 8,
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
            conjunto: 1,
          },
          {
            tipo: 'camisa',
            numero: '3',
            cor: 'Branca',
            manga: '64',
            marca: '5',
            extras: '',
            venda: false,
            conjunto: 1,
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
            conjunto: 1,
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
    expect(draft.ordem_servico.employee_id).toBeUndefined()
  })
})

describe('venda', () => {
  it('carrega só o que a OS tem e as datas de venda vazias', () => {
    expect(orderToItems(venda).map((i) => i.tipo)).toEqual(['paleto', 'gravata'])
    expect(orderToForm(venda)).toMatchObject({
      telefone: '+5534988887777',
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
        conjunto: 1,
      },
    ])
    expect(acessorios).toEqual([
      { tipo: 'gravata', cor: 'Azul', descricao: 'riscada', venda: true },
    ])
  })
})

describe('aluguel + venda', () => {
  it('carrega a flag venda de cada peça', () => {
    const items = orderToItems(aluguelVenda)
    expect(items.filter((i) => i.venda).map((i) => i.tipo)).toEqual(['camisa', 'gravata'])
    // Calça sem tamanho volta como null da API.
    expect(items.find((i) => i.tipo === 'calca')).toMatchObject({
      numero: '',
      ajusteComprimentoAtivo: true,
      ajusteComprimento: '3',
    })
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
    const p = buildOsPayload({ form, items: orderToItems(aluguelVenda), sinalForms: form.sinalForms })
    expect(p.ordem_servico.itens.some((i) => i.venda)).toBe(false)
    expect(p.ordem_servico.acessorios.some((a) => a.venda)).toBe(false)
  })
})

describe('colete', () => {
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

  it('parceria só vai no payload de administrador (o backend recusa de atendente)', () => {
    const form = { ...orderToForm(rascunho), isPartnership: true, partnershipType: 'LINK' }
    expect(buildOsPayload({ form }).ordem_servico).not.toHaveProperty('is_partnership')
    expect(buildOsPayload({ form, isAdmin: true }).ordem_servico).toMatchObject({
      is_partnership: true,
      partnership_type: 'LINK',
    })
    const off = buildOsPayload({ form: { ...form, isPartnership: false }, isAdmin: true }).ordem_servico
    expect(off).toMatchObject({ is_partnership: false, partnership_type: '' })
  })

  it('o evento vai como event_id; sem evento vai null, que desvincula (também no rascunho)', () => {
    const form = orderToForm(rascunho)
    expect(buildOsPayload({ form: { ...form, eventId: 4 } }).ordem_servico.event_id).toBe(4)
    expect(buildOsPayload({ form: { ...form, eventId: null }, draft: true }).ordem_servico.event_id).toBeNull()
    const { eventId, ...semCampo } = form
    expect(eventId === undefined || eventId === null).toBe(true)
    expect(buildOsPayload({ form: semCampo }).ordem_servico).not.toHaveProperty('event_id')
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
      event_id: null,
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

// ---------------------------------------------------------------------------
// Array-aware mappers: every item of a type is loaded and sent.

// What the backend hands back after saving `payload` (colete moves to itens
// with its descrição in extras), so a save → reload cycle can be replayed.
const echo = (order, payload) => ({
  ...order,
  ordem_servico: {
    ...order.ordem_servico,
    itens: [
      ...payload.ordem_servico.itens.map((i) => ({ extensor: false, ...i })),
      ...payload.ordem_servico.acessorios
        .filter((a) => a.tipo === 'colete')
        .map((a) => ({ tipo: 'colete', cor: a.cor, extras: a.descricao, venda: a.venda, marca: '' })),
    ],
    acessorios: payload.ordem_servico.acessorios.filter((a) => a.tipo !== 'colete'),
  },
})

describe('orderToItems', () => {
  it('carrega todas as peças de cada tipo na ordem da API', () => {
    const items = orderToItems(doisTernos)
    expect(items.map((i) => [i.tipo, i.conjunto])).toEqual([
      ['paleto', 1],
      ['paleto', 2],
      ['camisa', 1],
      ['calca', 1],
      ['calca', 2],
      ['gravata', 1],
      ['cinto', 1],
    ])
    expect(items[1]).toMatchObject({
      tipo: 'paleto',
      numero: '52',
      cor: 'Azul Marinho',
      manga: '63',
      marca: '4',
      ajuste: '',
      ajusteAtivo: false,
      extras: 'traje da recepção',
    })
    expect(items[4]).toMatchObject({
      tipo: 'calca',
      numero: '46',
      cintura: '92',
      perna: '106',
      ajusteCintura: '',
      ajusteCinturaAtivo: false,
      ajusteComprimento: '1',
      ajusteComprimentoAtivo: true,
      seguePaleto: false,
    })
    expect(items[6]).toMatchObject({ tipo: 'cinto', numero: '90', marca: '2', descricao: 'fivela prata' })
  })

  it('dá uid próprio a cada item', () => {
    const uids = orderToItems(doisTernos).map((i) => i.uid)
    expect(new Set(uids).size).toBe(uids.length)
  })

  it('lê o colete de itens com a descrição de extras', () => {
    expect(orderToItems(colete)).toEqual([
      expect.objectContaining({ tipo: 'colete', cor: 'Bege', descricao: 'abotoamento duplo' }),
    ])
  })

  it('calça sem tamanho (null) vira texto vazio', () => {
    const calca = orderToItems(aluguelVenda).find((i) => i.tipo === 'calca')
    expect(calca.numero).toBe('')
  })

  it('calça vazia carregada acompanha o paletó; calça com cor não', () => {
    const order = structuredClone(doisTernos)
    order.ordem_servico.itens[3] = { ...order.ordem_servico.itens[3], cor: '', marca: '' }
    const calcas = orderToItems(order).filter((i) => i.tipo === 'calca')
    expect(calcas.map((c) => c.seguePaleto)).toEqual([true, false])
  })

  it('aceita o tipo "calça" com acento (produto do estoque)', () => {
    const order = structuredClone(aluguelCompleto)
    order.ordem_servico.itens[2].tipo = 'calça'
    expect(orderToItems(order).map((i) => i.tipo)).toContain('calca')
  })

  it('traz a flag venda de cada item', () => {
    const vendidos = orderToItems(aluguelVenda).filter((i) => i.venda).map((i) => i.tipo)
    expect(vendidos).toEqual(['camisa', 'gravata'])
  })

  it('OS sem itens vira lista vazia', () => {
    expect(orderToItems(rascunho)).toEqual([])
  })
})

describe('buildOsPayload com lista de itens', () => {
  it('dois ternos: manda todas as peças com o conjunto de cada uma', () => {
    const { itens } = payloadFor(doisTernos).ordem_servico
    expect(itens.map((i) => [i.tipo, i.conjunto, i.cor])).toEqual([
      ['paleto', 1, 'Preto'],
      ['camisa', 1, 'Branca'],
      ['calca', 1, 'Preto'],
      ['paleto', 2, 'Azul Marinho'],
      ['calca', 2, 'Azul Marinho'],
    ])
    expect(itens[4]).toEqual({
      tipo: 'calca',
      numero: '46',
      cor: 'Azul Marinho',
      cintura: '92',
      perna: '106',
      marca: '4',
      ajuste_cintura: '',
      ajuste_comprimento: '1',
      extras: '',
      venda: false,
      conjunto: 2,
    })
  })

  it('dois ternos: salvar e recarregar não perde nada', () => {
    const first = payloadFor(doisTernos)
    const reloaded = echo(doisTernos, first)
    const second = payloadFor(reloaded)
    expect(second.ordem_servico.itens).toEqual(first.ordem_servico.itens)
    expect(second.ordem_servico.acessorios).toEqual(first.ordem_servico.acessorios)
    const tipos = orderToItems(reloaded).map((i) => i.tipo)
    expect(tipos.filter((t) => t === 'paleto')).toHaveLength(2)
    expect(tipos.filter((t) => t === 'calca')).toHaveLength(2)
  })

  it('colete continua indo em acessórios e volta igual', () => {
    const first = payloadFor(colete)
    const second = payloadFor(echo(colete, first))
    expect(second.ordem_servico.acessorios).toEqual(first.ordem_servico.acessorios)
  })

  it('aluguel + venda: a venda é por peça, não por tipo', () => {
    const form = { ...orderToForm(doisTernos), tipoPagamento: 'Aluguel + Venda' }
    let items = orderToItems(doisTernos)
    const segundoPaleto = items.filter((i) => i.tipo === 'paleto')[1]
    items = itemsReducer(items, { type: 'setSold', uids: [segundoPaleto.uid] })
    const { itens } = buildOsPayload({ form, items, sinalForms: [] }).ordem_servico
    expect(itens.filter((i) => i.tipo === 'paleto').map((i) => i.venda)).toEqual([false, true])
  })

  it('venda marca tudo como vendido; aluguel nada', () => {
    const items = orderToItems(doisTernos).map((i) => ({ ...i, venda: true }))
    const base = orderToForm(doisTernos)
    const vendido = buildOsPayload({ form: { ...base, tipoPagamento: 'Venda' }, items: orderToItems(doisTernos) })
    const alugado = buildOsPayload({ form: { ...base, tipoPagamento: 'Aluguel' }, items })
    expect(vendido.ordem_servico.itens.every((i) => i.venda)).toBe(true)
    expect(vendido.ordem_servico.acessorios.every((a) => a.venda)).toBe(true)
    expect(alugado.ordem_servico.itens.some((i) => i.venda)).toBe(false)
    expect(alugado.ordem_servico.acessorios.some((a) => a.venda)).toBe(false)
  })

  it('peça vazia não vai, a não ser que esteja vendida; acessório vazio vai', () => {
    let items = itemsReducer([], { type: 'add', tipo: 'paleto' })
    items = itemsReducer(items, { type: 'add', tipo: 'camisa' })
    items = itemsReducer(items, { type: 'toggleType', tipo: 'lenco', on: true })
    const camisa = items.find((i) => i.tipo === 'camisa')
    items = itemsReducer(items, { type: 'setSold', uids: [camisa.uid] })
    const form = { ...orderToForm(rascunho), tipoPagamento: 'Aluguel + Venda' }
    const p = buildOsPayload({ form, items }).ordem_servico
    expect(p.itens.map((i) => i.tipo)).toEqual(['camisa'])
    expect(p.acessorios).toEqual([{ tipo: 'lenco', cor: '', descricao: '', venda: false }])
  })
})

describe('buildOsPayload — regras dos itens (antes em osPayload)', () => {
  const form = { ...orderToForm(rascunho), tipoPagamento: 'Aluguel' }
  const send = (items, f = form) => buildOsPayload({ form: f, items }).ordem_servico

  it('envia o ajuste do paletó só quando marcado', () => {
    expect(send([createItem('paleto', { numero: '50', ajuste: '2' })]).itens[0].ajuste).toBe('')
    expect(
      send([createItem('paleto', { numero: '50', ajuste: '2', ajusteAtivo: true })]).itens[0].ajuste,
    ).toBe('2')
  })

  it('ajustes da calça seguem a mesma regra', () => {
    const [calca] = send([
      createItem('calca', {
        cor: 'Preto',
        ajusteCintura: '2',
        ajusteComprimento: '3',
        ajusteComprimentoAtivo: true,
      }),
    ]).itens
    expect(calca).toMatchObject({ ajuste_cintura: '', ajuste_comprimento: '3' })
  })

  it('descarta paletó, camisa e calça sem nenhum dado', () => {
    expect(send([createItem('paleto'), createItem('camisa'), createItem('calca')]).itens).toEqual([])
  })

  it('mantém peça com qualquer campo preenchido', () => {
    const itens = send([
      createItem('paleto'),
      createItem('camisa', { cor: 'Branca' }),
      createItem('calca', { extras: 'barra italiana' }),
    ]).itens
    expect(itens.map((i) => i.tipo)).toEqual(['camisa', 'calca'])
  })

  it('ajuste desmarcado não conta como dado', () => {
    expect(send([createItem('paleto', { ajuste: '3' })]).itens).toEqual([])
  })

  it('mantém peça vazia marcada como vendida em Aluguel + Venda', () => {
    const f = { ...form, tipoPagamento: 'Aluguel + Venda' }
    expect(send([createItem('camisa', { venda: true })], f).itens).toEqual([
      { tipo: 'camisa', numero: '', cor: '', manga: '', marca: '', extras: '', venda: true, conjunto: 1 },
    ])
  })

  it('todo acessório leva descrição; passante leva extensor; cinto, número e marca', () => {
    const acessorios = send([
      createItem('suspensorio', { cor: 'Preto', descricao: 'clip' }),
      createItem('passante', { cor: 'Preto', extensor: true, descricao: 'cetim' }),
      createItem('lenco', { cor: 'Vinho', descricao: 'bordado' }),
      createItem('cinto', { cor: 'Marrom', numero: '90', marca: '2', descricao: 'fivela prata' }),
    ]).acessorios
    const porTipo = Object.fromEntries(acessorios.map((a) => [a.tipo, a]))
    expect(porTipo.suspensorio.descricao).toBe('clip')
    expect(porTipo.passante).toEqual({
      tipo: 'passante',
      cor: 'Preto',
      extensor: true,
      descricao: 'cetim',
      venda: false,
    })
    expect(porTipo.lenco.descricao).toBe('bordado')
    expect(porTipo.cinto).toMatchObject({ descricao: 'fivela prata', numero: '90', marca: '2' })
  })

  it('envia meia com cor e descrição', () => {
    const f = { ...form, tipoPagamento: 'Venda' }
    expect(send([createItem('meia', { cor: 'Preto', descricao: 'social' })], f).acessorios).toEqual([
      { tipo: 'meia', cor: 'Preto', descricao: 'social', venda: true },
    ])
  })
})

// Round-2 H8: the loader cut the first two digits assuming "55", so a phone the
// old Triagem stored without the country code lost its DDD on the next save.
describe('telefone sem código do país', () => {
  const withPhone = (phone) => ({
    ...aluguelCompleto,
    client: { ...aluguelCompleto.client, contacts: [{ ...aluguelCompleto.client.contacts[0], phone }] },
  })

  it.each([
    ['34900000902', '+5534900000902', '5534900000902'],
    ['5534999998888', '+5534999998888', '5534999998888'],
    ['+5534999998888', '+5534999998888', '5534999998888'],
  ])('%s abre como %s e salva como %s (o DDD fica)', (stored, shown, sent) => {
    const form = orderToForm(withPhone(stored))
    expect(form.telefone).toBe(shown)
    expect(payloadFor(withPhone(stored)).cliente.contatos).toEqual([{ tipo: 'telefone', valor: sent }])
  })
})
