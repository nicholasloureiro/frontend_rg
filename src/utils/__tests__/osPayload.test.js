import { describe, it, expect } from 'vitest'
import { buildServiceOrderPayload, sameSinal } from '../osPayload'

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

describe('buildServiceOrderPayload — sinal com id, data e parcelas', () => {
  it('devolve id e data das linhas carregadas para o backend conciliar em vez de recriar', () => {
    const p = buildServiceOrderPayload(baseForm, {
      sinalForms: [
        { amount: '100.00', forma_pagamento: 'credito', parcelas: 3, id: 'e1', data: '2026-11-01T10:00:00-03:00' },
        { amount: '20', forma_pagamento: 'pix' },
      ],
    })
    expect(p.ordem_servico.pagamento.sinal.pagamentos).toEqual([
      { amount: 100, forma_pagamento: 'credito', parcelas: 3, id: 'e1', data: '2026-11-01T10:00:00-03:00' },
      { amount: 20, forma_pagamento: 'pix' },
    ])
  })

  it('parcelas só vão no crédito', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms: [{ amount: '50', forma_pagamento: 'pix', parcelas: 3 }] })
    expect(p.ordem_servico.pagamento.sinal.pagamentos[0]).toEqual({ amount: 50, forma_pagamento: 'pix' })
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
  })})

describe('buildServiceOrderPayload — atendente', () => {
  it('atendente pré-selecionado vai no rascunho e na finalização', () => {
    const form = { ...baseForm, employeeId: 41 }
    expect(buildServiceOrderPayload(form, { sinalForms }).ordem_servico.employee_id).toBe(41)
    expect(buildServiceOrderPayload(form, { sinalForms, draft: true }).ordem_servico.employee_id).toBe(41)
  })

  it('sem atendente o campo não vai, para não apagar o que está salvo', () => {
    expect('employee_id' in buildServiceOrderPayload(baseForm, { sinalForms }).ordem_servico).toBe(false)
    expect('employee_id' in buildServiceOrderPayload(baseForm, { sinalForms, draft: true }).ordem_servico).toBe(false)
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

  it.each([[true], [false]])(
    'sem escolha de cadastro existente não manda id nem usar_cliente_existente (draft=%s)',
    (draft) => {
      const p = buildServiceOrderPayload(baseForm, { sinalForms, draft })
      expect('id' in p.cliente).toBe(false)
      expect('usar_cliente_existente' in p.cliente).toBe(false)
    },
  )

  it.each([[true], [false]])(
    '"Usar este cliente" manda o id do dono do CPF e usar_cliente_existente (draft=%s)',
    (draft) => {
      const p = buildServiceOrderPayload({ ...baseForm, clienteExistenteId: 9 }, { sinalForms, draft })
      expect(p.cliente.id).toBe(9)
      expect(p.cliente.usar_cliente_existente).toBe(true)
    },
  )

  it('criança nunca vai vinculada a um cadastro por CPF', () => {
    const p = buildServiceOrderPayload({ ...baseForm, isInfant: true, clienteExistenteId: 9 }, { sinalForms })
    expect('usar_cliente_existente' in p.cliente).toBe(false)
  })

  it('telefone apagado (undefined do PhoneInput) não quebra', () => {
    const p = buildServiceOrderPayload({ ...baseForm, telefone: undefined }, { sinalForms })
    expect(p.cliente.contatos[0].valor).toBe('')
  })
})

describe('buildServiceOrderPayload — endereço opcional', () => {
  it('com endereço manda o endereço', () => {
    const p = buildServiceOrderPayload(baseForm)
    expect(p.cliente.enderecos).toEqual([
      { cep: '38400-000', rua: 'Rua A', numero: '10', bairro: 'Centro', complemento: '', cidade: 'Uberlândia' },
    ])
  })

  it.each([[true], [false]])(
    'sem endereço nenhum manda lista vazia (draft=%s): o servidor não grava um endereço em branco',
    (draft) => {
      const semEndereco = { ...baseForm, cep: '', rua: '', numero: '', bairro: '', complemento: '', cidade: '' }
      expect(buildServiceOrderPayload(semEndereco, { draft }).cliente.enderecos).toEqual([])
    },
  )

  it('campos ausentes contam como vazios', () => {
    const semCampos = { ...baseForm }
    ;['cep', 'rua', 'numero', 'bairro', 'complemento', 'cidade'].forEach((k) => delete semCampos[k])
    expect(buildServiceOrderPayload(semCampos).cliente.enderecos).toEqual([])
  })
})

describe('buildServiceOrderPayload — itens', () => {
  it('repassa itens e acessórios prontos', () => {
    const itens = [{ tipo: 'paleto', numero: '50', venda: false, conjunto: 1 }]
    const acessorios = [{ tipo: 'gravata', cor: 'Azul', descricao: 'lisa', venda: false }]
    const p = buildServiceOrderPayload(baseForm, { sinalForms, itens, acessorios })
    expect(p.ordem_servico.itens).toBe(itens)
    expect(p.ordem_servico.acessorios).toBe(acessorios)
  })

  it('sem itens manda listas vazias', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms })
    expect(p.ordem_servico.itens).toEqual([])
    expect(p.ordem_servico.acessorios).toEqual([])
  })
})

// The production backend rewrites every sinal entry (new id, date = now) when
// pagamentos arrive, and sets advance_payment = sinal.total on every save.
// Re-saving an untouched sinal must send neither.
describe('sinal guardado', () => {
  it('keepStoredSinal não manda pagamentos nem total: o backend antigo rebaixaria o valor pago', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms, keepStoredSinal: true, otherPaid: 300 })
    expect(p.ordem_servico.pagamento.sinal).toEqual({})
  })

  it('sem a opção manda os pagamentos como antes', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms })
    expect(p.ordem_servico.pagamento.sinal.pagamentos).toHaveLength(2)
    expect(p.ordem_servico.pagamento.sinal.total).toBe(50)
  })

  it('sinal alterado manda como total o valor pago: sinal + restante/parcial já lançados', () => {
    const p = buildServiceOrderPayload(baseForm, { sinalForms, otherPaid: 300 })
    expect(p.ordem_servico.pagamento.sinal.total).toBe(350)
  })
})

describe('sameSinal', () => {
  it('mesmo valor e forma, escritos de outro jeito, é o mesmo sinal', () => {
    expect(sameSinal([{ amount: '150', forma_pagamento: 'PIX' }], [{ amount: '150.00', forma_pagamento: 'pix' }])).toBe(true)
  })

  it('linhas vazias não contam', () => {
    expect(sameSinal([{ amount: '', forma_pagamento: '' }], [])).toBe(true)
    expect(sameSinal([], [{ amount: '0', forma_pagamento: '' }])).toBe(true)
  })

  it('valor, forma ou número de linhas diferente é outro sinal', () => {
    const loaded = [{ amount: '150', forma_pagamento: 'pix' }]
    expect(sameSinal(loaded, [{ amount: '160', forma_pagamento: 'pix' }])).toBe(false)
    expect(sameSinal(loaded, [{ amount: '150', forma_pagamento: 'dinheiro' }])).toBe(false)
    expect(sameSinal(loaded, [{ amount: '100', forma_pagamento: 'pix' }, { amount: '50', forma_pagamento: 'dinheiro' }])).toBe(false)
    expect(sameSinal(null, loaded)).toBe(false)
  })

  it('mudar só as parcelas do crédito também é mudança', () => {
    const loaded = [{ amount: '150', forma_pagamento: 'credito', parcelas: 1 }]
    expect(sameSinal(loaded, [{ amount: '150', forma_pagamento: 'credito', parcelas: 3 }])).toBe(false)
    expect(sameSinal(loaded, [{ amount: '150.00', forma_pagamento: 'credito' }])).toBe(true)
  })
})

describe('telefone vai sempre com 55 + DDD', () => {
  it.each([
    ['34999990000', '5534999990000'],
    ['(34) 99999-0000', '5534999990000'],
    ['+5534999990000', '5534999990000'],
  ])('%s → %s', (telefone, valor) => {
    const p = buildServiceOrderPayload({ ...baseForm, telefone }, { sinalForms })
    expect(p.cliente.contatos).toEqual([{ tipo: 'telefone', valor }])
  })
})
