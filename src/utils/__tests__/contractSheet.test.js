import { describe, it, expect } from 'vitest'
import { createItem, itemsReducer } from '../osItems'
import { sheetItemRows, sheetFacts } from '../contractSheet'

// A via compacta do contrato lista cada peça numa linha só ("Nº 50 · Cor
// Preto · …") e o cabeçalho traz só o que identifica a locação.

const hydrate = (items) => itemsReducer([], { type: 'hydrate', items })
const brandName = (id) => ({ 3: 'Marca Três' })[id] || ''

describe('sheetItemRows', () => {
  it('peças do terno numa linha, sem rótulos vazios nem "Ajuste Não"', () => {
    const items = hydrate([
      createItem('paleto', { numero: '50', cor: 'preto', manga: '62', marca: '3', extras: 'lapela de cetim' }),
      createItem('calca', { numero: '44', cintura: '', perna: '' }),
    ])
    const rows = sheetItemRows(items, { modalidade: 'Aluguel', brandName })
    expect(rows.map((r) => [r.title, r.text])).toEqual([
      ['Paletó', 'Nº 50 · Cor Preto · Manga 62 · Marca Marca Três · Extras lapela de cetim'],
      ['Calça', 'Nº 44'],
    ])
  })

  it('acessórios trazem o texto da prévia e a venda aparece em Aluguel + Venda', () => {
    const items = hydrate([createItem('gravata', { cor: 'vinho', descricao: 'lisa', venda: true })])
    const [row] = sheetItemRows(items, { modalidade: 'Aluguel + Venda', brandName })
    expect(row.title).toBe('Gravata')
    expect(row.text).toMatch(/Vinho/)
    expect(row.text).toMatch(/lisa/)
    expect(row.sold).toBe(true)
  })

  it('OS sem peças: lista vazia', () => {
    expect(sheetItemRows([], { modalidade: 'Aluguel', brandName })).toEqual([])
  })
})

describe('sheetFacts', () => {
  const form = {
    nome: 'joão da silva',
    telefone: '+5534999998888',
    cpf: '52998224725',
    isInfant: false,
    rua: 'rua das flores',
    numero: '100',
    bairro: 'centro',
    cidade: 'Uberlândia',
    eventName: 'formatura medicina',
    dataEvento: '2026-12-12',
    dataProva: '',
    dataRetirada: '2026-12-10',
    dataDevolucao: '2026-12-15',
    tipoPagamento: 'Aluguel',
  }

  it('cliente, CPF, telefone, endereço, evento e as datas da locação', () => {
    const facts = Object.fromEntries(sheetFacts(form).map((f) => [f.label, f.value]))
    expect(facts).toMatchObject({
      Cliente: 'João Da Silva',
      CPF: '529.982.247-25',
      Evento: 'Formatura Medicina · 12/12/2026',
      Retirada: '10/12/2026',
      Devolução: '15/12/2026',
      Modalidade: 'Aluguel',
    })
    expect(facts.Telefone).toMatch(/99999-8888/)
    expect(facts.Endereço).toMatch(/Rua Das Flores, 100/)
    // Sem prova marcada a linha continua, com traço: a loja escreve à mão.
    expect(facts.Prova).toBe('—')
  })

  it('criança não tem CPF e endereço vazio não ocupa linha', () => {
    const facts = sheetFacts({ ...form, isInfant: true, cpf: '', rua: '', numero: '', bairro: '', cidade: '' })
    const byLabel = Object.fromEntries(facts.map((f) => [f.label, f.value]))
    expect(byLabel.CPF).toBe('Criança')
    expect(byLabel.Endereço).toBeUndefined()
  })
})
