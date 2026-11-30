import { describe, it, expect } from 'vitest'
import { createItem, itemsReducer } from '../osItems'
import {
  previewItemTitle,
  suitPreviewCards,
  accessoryPreviewLines,
  soldItemOptions,
  filledDetails,
  previewAddress,
  previewPaymentRows,
} from '../osPreview'
import { orderToForm } from '../osMappers'

const hydrate = (items) => itemsReducer([], { type: 'hydrate', items })
const brandName = (id) => ({ 3: 'Marca Três', 4: 'Marca Quatro' })[id] || 'Não informada'

describe('previewItemTitle', () => {
  it('sem número quando só há uma peça do tipo', () => {
    const items = hydrate([createItem('paleto'), createItem('calca')])
    expect(previewItemTitle(items[0], items)).toBe('Paletó')
  })

  it('numera quando há mais de uma', () => {
    const items = hydrate([createItem('paleto'), createItem('paleto')])
    expect(items.map((i) => previewItemTitle(i, items))).toEqual(['Paletó 1', 'Paletó 2'])
  })
})

describe('suitPreviewCards', () => {
  it('lista só as peças que vão ser gravadas, por conjunto', () => {
    const items = hydrate([
      createItem('paleto', { cor: 'preto', numero: '50' }),
      createItem('paleto', { cor: 'azul', numero: '52' }),
      createItem('camisa'),
      createItem('calca', { cor: 'preto' }),
      createItem('calca', { cor: 'azul' }),
    ])
    const cards = suitPreviewCards(items, { modalidade: 'Aluguel', brandName })
    expect(cards.map((c) => c.title)).toEqual(['Paletó 1', 'Calça 1', 'Paletó 2', 'Calça 2'])
  })

  it('sem peças não mostra cartão nenhum', () => {
    expect(suitPreviewCards([], { modalidade: 'Aluguel', brandName })).toEqual([])
  })

  it('paletó mostra as mesmas linhas de antes', () => {
    const [card] = suitPreviewCards(
      hydrate([createItem('paleto', { numero: '50', cor: 'azul marinho', manga: '62', marca: '3', extras: 'lapela' })]),
      { modalidade: 'Aluguel', brandName },
    )
    expect(card.details).toEqual([
      { label: 'Nº', value: '50' },
      { label: 'Cor', value: 'Azul Marinho' },
      { label: 'Manga', value: '62' },
      { label: 'Marca', value: 'Marca Três' },
      { label: 'Ajuste', value: 'Não' },
      { label: 'Extras', value: 'lapela' },
    ])
  })

  it('ajuste do paletó aparece quando marcado', () => {
    const [card] = suitPreviewCards(
      hydrate([createItem('paleto', { numero: '50', ajuste: '2', ajusteAtivo: true })]),
      { modalidade: 'Aluguel', brandName },
    )
    expect(card.details).toContainEqual({ label: 'Ajuste', value: '2' })
  })

  it('camisa mostra Nº, Cor, Manga, Marca e Extras', () => {
    const [card] = suitPreviewCards(hydrate([createItem('camisa', { cor: 'branca' })]), {
      modalidade: 'Aluguel',
      brandName,
    })
    expect(card.details.map((d) => d.label)).toEqual(['Nº', 'Cor', 'Manga', 'Marca', 'Extras'])
  })

  it('calça mostra os ajustes só quando marcados, em cm', () => {
    const [card] = suitPreviewCards(
      hydrate([
        createItem('calca', {
          cor: 'preto',
          cintura: '88',
          perna: '104',
          ajusteCintura: '2',
          ajusteCinturaAtivo: true,
          ajusteComprimento: '3',
        }),
      ]),
      { modalidade: 'Aluguel', brandName },
    )
    expect(card.details).toEqual([
      { label: 'Nº', value: '' },
      { label: 'Cor', value: 'Preto' },
      { label: 'Cós', value: '88' },
      { label: 'Comprimento', value: '104' },
      { label: 'Marca', value: 'Não informada' },
      { label: 'Ajuste Cós', value: '2 cm' },
      { label: 'Extras', value: '' },
    ])
  })

  it('marca a peça vendida em Aluguel + Venda e mostra peça vazia vendida', () => {
    const items = hydrate([createItem('camisa', { venda: true }), createItem('paleto', { cor: 'preto' })])
    const cards = suitPreviewCards(items, { modalidade: 'Aluguel + Venda', brandName })
    expect(cards.map((c) => [c.title, c.sold])).toEqual([
      ['Paletó', false],
      ['Camisa', true],
    ])
    expect(suitPreviewCards(items, { modalidade: 'Aluguel', brandName }).map((c) => c.sold)).toEqual([false])
  })
})

describe('accessoryPreviewLines', () => {
  it('segue a ordem do catálogo e só junta partes preenchidas', () => {
    const items = hydrate([
      createItem('meia', { cor: 'preto', descricao: 'social' }),
      createItem('gravata', { cor: 'vinho' }),
    ])
    expect(accessoryPreviewLines(items, { modalidade: 'Aluguel', brandName })).toEqual([
      { key: 'gravata', label: 'Gravata', value: 'Vinho', sold: false },
      { key: 'meia', label: 'Meia', value: 'Preto - social', sold: false },
    ])
  })

  it('cinto e sapato com tamanho e marca; passante com extensor', () => {
    const items = hydrate([
      createItem('passante', { cor: 'preto', extensor: true }),
      createItem('cinto', { cor: 'marrom', numero: '90', marca: '3', descricao: 'fivela' }),
      createItem('sapato', { cor: 'preto', numero: '41' }),
    ])
    expect(
      accessoryPreviewLines(items, { modalidade: 'Aluguel', brandName }).map((l) => [l.label, l.value]),
    ).toEqual([
      ['Passante', 'Preto'],
      ['Extensor', 'Sim'],
      ['Cinto', 'Marrom - 90cm - fivela (Marca Três)'],
      ['Sapato', 'Preto - Número 41'],
    ])
  })

  it('marca fora da lista carregada não imprime "()" vazio', () => {
    const items = hydrate([
      createItem('cinto', { cor: 'preto', numero: '100', marca: '9' }),
      createItem('sapato', { cor: 'preto', numero: '41', marca: '9' }),
    ])
    expect(
      accessoryPreviewLines(items, { modalidade: 'Aluguel', brandName: () => '' }).map((l) => l.value),
    ).toEqual(['Preto - 100cm', 'Preto - Número 41'])
  })

  it('venda marca tudo como vendido', () => {
    const lines = accessoryPreviewLines(hydrate([createItem('lenco')]), { modalidade: 'Venda', brandName })
    expect(lines[0].sold).toBe(true)
  })
})

describe('soldItemOptions', () => {
  it('oferece cada item da OS pelo nome do cartão', () => {
    const items = hydrate([createItem('paleto'), createItem('gravata'), createItem('paleto')])
    expect(soldItemOptions(items)).toEqual([
      { value: items[0].uid, label: 'Paletó 1' },
      { value: items[2].uid, label: 'Paletó 2' },
      { value: items[1].uid, label: 'Gravata' },
    ])
  })
})

describe('filledDetails', () => {
  it('tira as linhas vazias para a lista compacta não imprimir rótulo sem valor', () => {
    const details = [
      { label: 'Nº', value: '50' },
      { label: 'Cor', value: '' },
      { label: 'Marca', value: undefined },
      { label: 'Extras', value: '  ' },
      { label: 'Manga', value: '62' },
    ]
    expect(filledDetails(details)).toEqual([
      { label: 'Nº', value: '50' },
      { label: 'Manga', value: '62' },
    ])
  })
})

describe('previewAddress', () => {
  it('junta só as partes preenchidas', () => {
    expect(
      previewAddress({ rua: 'rua das flores', numero: '100', complemento: '', bairro: 'centro', cidade: 'Uberlândia' }),
    ).toBe('Rua Das Flores, 100 - Centro, Uberlândia')
  })

  it('com complemento', () => {
    expect(
      previewAddress({ rua: 'rua a', numero: '1', complemento: 'apto 2', bairro: 'centro', cidade: 'uberlândia' }),
    ).toBe('Rua A, 1 - Apto 2 - Centro, Uberlândia')
  })

  it('sem endereço o contrato mostra um traço', () => {
    expect(previewAddress({ rua: '', numero: '', complemento: '', bairro: '', cidade: '' })).toBe('—')
    expect(previewAddress({})).toBe('—')
  })
})

describe('previewPaymentRows', () => {
  it('na OS em edição o sinal vem do formulário, uma linha por forma, com parcelas quando houver', () => {
    const rows = previewPaymentRows({
      sinalForms: [
        { amount: '100.00', forma_pagamento: 'pix' },
        { amount: '50.00', forma_pagamento: 'credito', parcelas: 3 },
        { amount: '', forma_pagamento: '' },
      ],
      paymentDetails: [{ id: 'a1', tipo: 'sinal', amount: 150, forma_pagamento: 'pix' }],
    })
    expect(rows.map(({ kind, method, amount }) => [kind, method, amount])).toEqual([
      ['Sinal', 'Pix', 100],
      ['Sinal', 'Crédito 3x', 50],
    ])
  })

  it('pagamentos já lançados depois do sinal (restante, estorno) entram junto', () => {
    const rows = previewPaymentRows({
      sinalForms: [{ amount: '150.00', forma_pagamento: 'PIX' }],
      paymentDetails: [
        { id: 'a1', tipo: 'sinal', amount: 150, forma_pagamento: 'pix' },
        { id: 'a2', tipo: 'restante', amount: 300, forma_pagamento: 'CREDITO', parcelas: 2 },
        { id: 'a3', tipo: 'estorno', amount: 20, forma_pagamento: 'dinheiro' },
      ],
    })
    expect(rows.map(({ kind, method, amount }) => [kind, method, amount])).toEqual([
      ['Sinal', 'Pix', 150],
      ['Restante', 'Crédito 2x', 300],
      ['Estorno', 'Dinheiro', -20],
    ])
  })

  it('na OS somente leitura tudo vem do que foi lançado', () => {
    const rows = previewPaymentRows({
      readOnly: true,
      sinalForms: [{ amount: '150.00', forma_pagamento: 'pix' }],
      paymentDetails: [
        { id: 'a1', tipo: 'sinal', amount: 100, forma_pagamento: 'pix' },
        { id: 'a2', tipo: 'sinal', amount: 50, forma_pagamento: 'debito' },
      ],
    })
    expect(rows.map(({ kind, method, amount }) => [kind, method, amount])).toEqual([
      ['Sinal', 'Pix', 100],
      ['Sinal', 'Débito', 50],
    ])
  })

  it('somente leitura sem lançamentos (OS antiga) cai no sinal do formulário', () => {
    const rows = previewPaymentRows({
      readOnly: true,
      sinalForms: [{ amount: '80.00', forma_pagamento: 'dinheiro' }],
      paymentDetails: undefined,
    })
    expect(rows.map(({ kind, method, amount }) => [kind, method, amount])).toEqual([
      ['Sinal', 'Dinheiro', 80],
    ])
  })

  it('valor zero não vira linha e forma vazia aparece como Não informado', () => {
    const rows = previewPaymentRows({
      sinalForms: [{ amount: '40', forma_pagamento: '' }],
      paymentDetails: [{ id: 'z', tipo: 'parcial', amount: 0, forma_pagamento: 'pix' }],
    })
    expect(rows.map(({ kind, method, amount }) => [kind, method, amount])).toEqual([
      ['Sinal', 'Não informado', 40],
    ])
  })

  it('cada linha tem chave única para o React', () => {
    const rows = previewPaymentRows({
      sinalForms: [
        { amount: '10', forma_pagamento: 'pix' },
        { amount: '10', forma_pagamento: 'pix' },
      ],
      // Sem id no livro e o mesmo sinal reenviado: as chaves não podem colidir.
      paymentDetails: [
        { tipo: 'sinal', amount: 10, forma_pagamento: 'pix' },
        { tipo: 'sinal', amount: 10, forma_pagamento: 'pix' },
        { tipo: 'indenizacao', amount: 5, forma_pagamento: 'pix' },
      ],
    })
    expect(new Set(rows.map((r) => r.key)).size).toBe(3)
    expect(rows[2].kind).toBe('Indenização')
  })

  // O detalhe da API (payments.payment_details_payload) devolve sinal =
  // advance_payment, o líquido de TODO o livro, e forma = as formas juntas;
  // orderToForm transforma isso numa linha-resumo de sinal.
  const orderWithPickup = {
    id: 77,
    ordem_servico: {
      modalidade: 'Aluguel',
      pagamento: {
        total: 450,
        sinal: 450,
        restante: 0,
        forma_pagamento: 'pix, dinheiro',
        payment_details: [
          { id: 'a', tipo: 'sinal', amount: 150, forma_pagamento: 'pix', parcelas: null },
          { id: 'b', tipo: 'restante', amount: 300, forma_pagamento: 'dinheiro', parcelas: null },
        ],
      },
    },
    cliente: { nome: 'x' },
  }
  const ledgerOf = (order) => order.ordem_servico.pagamento.payment_details
  const asTuples = (rows) => rows.map(({ kind, method, amount }) => [kind, method, amount])

  it('OS em edição com restante já pago: a linha-resumo do formulário não soma de novo', () => {
    const { sinalForms } = orderToForm(orderWithPickup)
    const rows = previewPaymentRows({ sinalForms, paymentDetails: ledgerOf(orderWithPickup) })
    expect(asTuples(rows)).toEqual([
      ['Sinal', 'Pix', 150],
      ['Restante', 'Dinheiro', 300],
    ])
    expect(rows.reduce((sum, r) => sum + r.amount, 0)).toBe(450)
  })

  it('resumo alterado que o backend recusaria gravar: imprime o que está lançado', () => {
    // Com restante no livro, mudar o dinheiro do sinal é recusado
    // (reconcile_form_sinal), então o papel não pode mostrar o valor digitado.
    const rows = previewPaymentRows({
      sinalForms: [{ amount: '400', forma_pagamento: 'pix, dinheiro' }],
      paymentDetails: ledgerOf(orderWithPickup),
    })
    expect(asTuples(rows)).toEqual([
      ['Sinal', 'Pix', 150],
      ['Restante', 'Dinheiro', 300],
    ])
  })

  it('livro só com sinal e forma trocada no formulário: imprime o novo sinal', () => {
    const rows = previewPaymentRows({
      sinalForms: [{ amount: '150', forma_pagamento: 'dinheiro' }],
      paymentDetails: [{ id: 'a', tipo: 'sinal', amount: 150, forma_pagamento: 'pix' }],
    })
    expect(asTuples(rows)).toEqual([['Sinal', 'Dinheiro', 150]])
  })

  it('voucher no livro conta como pagamento fora do sinal', () => {
    const ledger = [
      { id: 'a', tipo: 'sinal', amount: 100, forma_pagamento: 'pix' },
      { id: 'v', tipo: 'sinal', amount: 50, forma_pagamento: 'voucher', voucher_id: 3 },
    ]
    const { sinalForms } = orderToForm({
      id: 1,
      ordem_servico: { pagamento: { total: 150, sinal: 150, forma_pagamento: 'pix, voucher', payment_details: ledger } },
      cliente: { nome: 'x' },
    })
    expect(asTuples(previewPaymentRows({ sinalForms, paymentDetails: ledger }))).toEqual([
      ['Sinal', 'Pix', 100],
      ['Sinal', 'Voucher', 50],
    ])
  })

  it('estorno sai negativo e o resumo líquido é reconhecido', () => {
    const ledger = [
      { id: 'a', tipo: 'sinal', amount: 150, forma_pagamento: 'pix' },
      { id: 'e', tipo: 'estorno', amount: 20, forma_pagamento: 'pix' },
    ]
    const rows = previewPaymentRows({
      sinalForms: [{ amount: '130', forma_pagamento: 'pix' }],
      paymentDetails: ledger,
    })
    expect(asTuples(rows)).toEqual([
      ['Sinal', 'Pix', 150],
      ['Estorno', 'Pix', -20],
    ])
  })
})
