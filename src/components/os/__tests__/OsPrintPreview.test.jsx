import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import OsPrintPreview from '../OsPrintPreview'
import { createItem, itemsReducer } from '../../../utils/osItems'
import { PDF_BLOCK_SELECTOR } from '../../../utils/osPdf'
import contrato from './fixtures/contrato-texto.json'

// contrato-texto.json is the contract text rendered by OrdemServico.jsx
// before the preview moved here (commit c07e4d4). The clauses are a legal
// text: the layout may change, the words may not.

const hydrate = (items) => itemsReducer([], { type: 'hydrate', items })
const brandName = (id) => ({ 3: 'Marca Três' })[id] || ''

const form = {
  nome: 'joão da silva',
  telefone: '+5534999998888',
  email: 'joao@exemplo.com',
  cpf: '52998224725',
  isInfant: false,
  cep: '38400000',
  rua: 'rua das flores',
  numero: '100',
  bairro: 'centro',
  complemento: '',
  cidade: 'Uberlândia',
  dataPedido: '2026-11-20',
  dataEvento: '2026-12-12',
  dataRetirada: '2026-12-10',
  dataProva: '',
  dataDevolucao: '2026-12-15',
  tipoPagamento: 'Aluguel',
  total: '450.00',
  sinal: '150.00',
  restante: '300.00',
}

const items = hydrate([
  createItem('paleto', { numero: '50', cor: 'preto', marca: '3', extras: 'lapela de cetim' }),
  createItem('camisa'),
  createItem('gravata', { cor: 'vinho', descricao: 'lisa' }),
])

const renderPreview = (props = {}) =>
  render(
    <OsPrintPreview
      orderId={1207}
      form={form}
      items={items}
      payments={[]}
      brandName={brandName}
      {...props}
    />,
  )

describe('OsPrintPreview', () => {
  it('mostra o número da OS', () => {
    renderPreview()
    expect(screen.getByText('OS #1207')).toBeInTheDocument()
  })

  it('sem id não inventa número: nada de "OS #Nova"', () => {
    const { container } = renderPreview({ orderId: null })
    expect(container.textContent).not.toMatch(/OS #/)
    expect(container.textContent).not.toMatch(/Nova/)
  })

  it('lista só as peças incluídas, com extras e descrição', () => {
    renderPreview()
    const lista = screen.getByRole('table', { name: 'Itens da OS' })
    expect(within(lista).getByText('Paletó')).toBeInTheDocument()
    expect(within(lista).getByText('Gravata')).toBeInTheDocument()
    // A camisa está vazia: não vai para a OS, não vai para o papel.
    expect(within(lista).queryByText('Camisa')).not.toBeInTheDocument()
    expect(within(lista).getByText(/lapela de cetim/)).toBeInTheDocument()
    expect(within(lista).getByText(/Vinho - Lisa|Vinho - lisa/)).toBeInTheDocument()
    // Sem marca não imprime "Marca: Não informada".
    expect(lista.textContent).not.toMatch(/Não informada/)
  })

  it('numera as peças quando há mais de uma do tipo', () => {
    renderPreview({
      items: hydrate([
        createItem('paleto', { numero: '50' }),
        createItem('paleto', { numero: '52', extras: 'traje da recepção' }),
      ]),
    })
    const lista = screen.getByRole('table', { name: 'Itens da OS' })
    expect(within(lista).getByText('Paletó 1')).toBeInTheDocument()
    expect(within(lista).getByText('Paletó 2')).toBeInTheDocument()
    expect(within(lista).getByText(/traje da recepção/)).toBeInTheDocument()
  })

  it('sem peça nenhuma diz isso em vez de cards vazios', () => {
    renderPreview({ items: [] })
    expect(screen.getByText('Nenhuma peça escolhida')).toBeInTheDocument()
  })

  it('linhas de pagamento com forma e parcelas', () => {
    renderPreview({
      payments: [
        { key: 'a', kind: 'Sinal', method: 'Pix', amount: 100 },
        { key: 'b', kind: 'Sinal', method: 'Crédito 3x', amount: 50 },
      ],
    })
    const linhas = screen.getByRole('list', { name: 'Pagamentos lançados' })
    const textos = within(linhas).getAllByRole('listitem').map((li) => li.textContent.replace(/\s+/g, ' '))
    expect(textos).toEqual(['Sinal · Pix R$ 100,00', 'Sinal · Crédito 3x R$ 50,00'])
  })

  it('endereço e datas vazios saem como traço', () => {
    renderPreview({ form: { ...form, rua: '', numero: '', bairro: '', cidade: '', cep: '', dataProva: '' } })
    const preview = document.getElementById('os-preview')
    expect(within(preview).getByText('Endereço:').nextSibling.textContent).toBe('—')
    expect(within(preview).getByText('Data da Prova:').nextSibling.textContent).toBe('—')
  })

  it('mostra o motivo quando a OS foi recusada', () => {
    renderPreview({ refusal: { reason: 'preço', justification: 'achou caro' } })
    expect(screen.getByText('OS RECUSADA')).toBeInTheDocument()
    expect(screen.getByText('Preço')).toBeInTheDocument()
    expect(screen.getByText('Achou Caro')).toBeInTheDocument()
  })

  it('o texto do contrato é exatamente o de antes', () => {
    renderPreview()
    const conteudo = document.querySelector('.contract-content')
    expect(conteudo.closest('.contract-section').querySelector('h4').textContent).toBe(contrato.h4)
    expect([...conteudo.querySelectorAll('p')].map((p) => p.textContent)).toEqual(contrato.paras)
    expect(conteudo.querySelector('.signature-area').textContent).toBe(contrato.sig)
    expect(conteudo.textContent).toBe(contrato.full)
  })

  it('marca os blocos que o PDF não pode cortar ao meio', () => {
    renderPreview()
    const preview = document.getElementById('os-preview')
    const blocks = [...preview.querySelectorAll(PDF_BLOCK_SELECTOR)]
    // Cabeçalho, cliente, 2 linhas de item (+ cabeçalho da tabela), pagamento,
    // 6 cláusulas + declaração e a assinatura.
    const linhas = preview.querySelectorAll('tbody tr')
    linhas.forEach((tr) => expect(blocks).toContain(tr))
    const paragrafos = [...preview.querySelectorAll('.contract-content p')]
    // Cada cláusula é um bloco.
    paragrafos.slice(0, 6).forEach((p) => expect(blocks).toContain(p))
    // A declaração e a linha de assinatura ficam juntas na mesma página.
    const declaracao = blocks.find((b) => b.contains(paragrafos[6]))
    expect(declaracao).toBeDefined()
    expect(declaracao.contains(preview.querySelector('.signature-area'))).toBe(true)
    // Nenhum bloco dentro de outro: a paginação mede cada um uma vez só.
    blocks.forEach((b) => blocks.forEach((o) => o !== b && expect(b.contains(o)).toBe(false)))
  })
})
