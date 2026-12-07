import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import OsContractSheet from '../OsContractSheet'
import { createItem, itemsReducer } from '../../../utils/osItems'

// A via do contrato numa folha: cabeçalho com OS, data e cliente, itens numa
// tabela curta, resumo do pagamento, cláusulas em duas colunas e as
// declarações com linha de assinatura no fim.

const contrato = {
  id: 1,
  version: 1,
  title: 'CONTRATO DE LOCAÇÃO',
  clauses: [
    { titulo: 'CLÁUSULA 1a – DO OBJETO', texto: 'Locação dos trajes.' },
    { titulo: 'CLÁUSULA 3a – DO CANCELAMENTO', texto: 'Em caso de desistência:\nI – primeira\nII – segunda' },
  ],
  declarations: ['Declaro que li e concordo.', 'Declaro ter recebido os itens.'],
}

const form = {
  nome: 'joão da silva',
  telefone: '+5534999998888',
  cpf: '52998224725',
  dataPedido: '2026-11-20',
  eventName: 'formatura',
  dataEvento: '2026-12-12',
  dataProva: '2026-12-01',
  dataRetirada: '2026-12-10',
  dataDevolucao: '2026-12-15',
  tipoPagamento: 'Aluguel',
  total: '450.00',
  sinal: '150.00',
  restante: '300.00',
}

const items = itemsReducer([], {
  type: 'hydrate',
  items: [createItem('paleto', { numero: '50', cor: 'preto' }), createItem('gravata', { cor: 'vinho' })],
})

const renderSheet = (props = {}) =>
  render(
    <OsContractSheet
      orderId={1207}
      form={form}
      items={items}
      payments={[{ key: 'p1', kind: 'Sinal', method: 'Crédito 3x', amount: 150 }]}
      brandName={() => ''}
      contract={contrato}
      {...props}
    />,
  )

describe('OsContractSheet', () => {
  it('cabeçalho: título do contrato, logo com texto alternativo, OS nº e data', () => {
    renderSheet({ via: 'VIA DO CLIENTE' })
    expect(screen.getByText('VIA DO CLIENTE')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'CONTRATO DE LOCAÇÃO' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Roupa de Gala' })).toBeInTheDocument()
    expect(screen.getByText('1207')).toBeInTheDocument()
    expect(screen.getByText('20/11/2026')).toBeInTheDocument()
  })

  it('cliente, CPF, evento e as datas de prova, retirada e devolução', () => {
    renderSheet()
    expect(screen.getByText('João Da Silva')).toBeInTheDocument()
    expect(screen.getByText('529.982.247-25')).toBeInTheDocument()
    expect(screen.getByText('Formatura · 12/12/2026')).toBeInTheDocument()
    expect(screen.getByText('01/12/2026')).toBeInTheDocument()
    expect(screen.getByText('10/12/2026')).toBeInTheDocument()
    expect(screen.getByText('15/12/2026')).toBeInTheDocument()
  })

  it('itens numa linha cada e pagamento com forma e parcelas', () => {
    const { container } = renderSheet()
    const tabela = screen.getByRole('table', { name: 'Itens da OS' })
    expect(within(tabela).getAllByRole('row')).toHaveLength(2)
    expect(within(tabela).getByText('Nº 50 · Cor Preto')).toBeInTheDocument()
    const pagamento = container.querySelector('.os-sheet__pay').textContent.replace(/\s+/g, ' ')
    expect(pagamento).toMatch(/Total: R\$ 450,00/)
    expect(pagamento).toMatch(/Restante: R\$ 300,00/)
    expect(pagamento).toMatch(/Sinal · Crédito 3x R\$ 150,00/)
  })

  it('cláusulas no bloco de duas colunas e declarações com assinatura no fim', () => {
    const { container } = renderSheet()
    const clausulas = container.querySelector('.os-sheet__clauses')
    expect(clausulas.querySelectorAll('.contract-text-clause')).toHaveLength(2)
    expect(clausulas.textContent).toMatch(/II – segunda/)
    expect(clausulas.querySelector('.contract-text-declarations')).toBeNull()
    const declaracoes = container.querySelector('.os-sheet__declarations')
    expect(declaracoes.querySelectorAll('.contract-text-signature')).toHaveLength(2)
    // O título sai uma vez, no cabeçalho.
    expect(container.querySelector('.contract-text-title')).toBeNull()
  })

  it('o tamanho da fonte escolhido pelo ajuste vai para a variável da folha', () => {
    const { container } = renderSheet({ fontPt: 8 })
    expect(container.querySelector('[data-os-sheet]').style.getPropertyValue('--sheet-font')).toBe('8pt')
  })

  it('sem o texto do contrato avisa em vez de sair sem cláusulas', () => {
    renderSheet({ contract: null })
    expect(screen.getByText('Carregando o texto do contrato…')).toBeInTheDocument()
  })
})
