import { describe, it, expect } from 'vitest'
import {
  ACCESSORIES,
  selectedAccessoryKeys,
  joinFilled,
  createItem,
  isItemEmpty,
  itemsReducer,
  itemLabel,
  copySuitAttrs,
  suitSourceFor,
} from '../osItems'

describe('ACCESSORIES', () => {
  it('lista os acessórios na ordem do formulário, com meia', () => {
    expect(ACCESSORIES.map((a) => a.key)).toEqual([
      'suspensorio',
      'passante',
      'lenco',
      'gravata',
      'cinto',
      'sapato',
      'meia',
      'colete',
    ])
    expect(ACCESSORIES.find((a) => a.key === 'meia').label).toBe('Meia')
  })
})

describe('selectedAccessoryKeys', () => {
  it('devolve as chaves marcadas no formulário', () => {
    expect(selectedAccessoryKeys({ lenco: true, meia: true, cinto: false })).toEqual([
      'lenco',
      'meia',
    ])
  })
})

describe('joinFilled', () => {
  it('junta só as partes preenchidas', () => {
    expect(joinFilled(['Azul', '', null, 'lisa'])).toBe('Azul - lisa')
    expect(joinFilled(['Azul'])).toBe('Azul')
    expect(joinFilled(['', undefined])).toBe('')
  })

  it('aceita separador próprio', () => {
    expect(joinFilled(['a', 'b'], ' · ')).toBe('a · b')
  })
})

const ofType = (items, tipo) => items.filter((i) => i.tipo === tipo)

describe('createItem', () => {
  it('cria item vazio com uid único', () => {
    const a = createItem('paleto')
    const b = createItem('paleto')
    expect(a.uid).not.toBe(b.uid)
    expect(a).toMatchObject({
      tipo: 'paleto',
      numero: '',
      cor: '',
      marca: '',
      ajuste: '',
      ajusteAtivo: false,
      extras: '',
      descricao: '',
      extensor: false,
      venda: false,
      conjunto: 1,
    })
  })

  it('aceita atributos iniciais', () => {
    expect(createItem('gravata', { cor: 'Azul' }).cor).toBe('Azul')
  })
})

describe('isItemEmpty', () => {
  it('item recém-criado é vazio', () => {
    expect(isItemEmpty(createItem('camisa'))).toBe(true)
  })

  it('qualquer campo preenchido conta', () => {
    expect(isItemEmpty(createItem('calca', { perna: '104' }))).toBe(false)
    expect(isItemEmpty(createItem('gravata', { descricao: 'lisa' }))).toBe(false)
  })

  it('ajuste só conta quando marcado', () => {
    expect(isItemEmpty(createItem('paleto', { ajuste: '2' }))).toBe(true)
    expect(isItemEmpty(createItem('paleto', { ajuste: '2', ajusteAtivo: true }))).toBe(false)
  })
})

describe('itemLabel', () => {
  it('numera peças do traje pela ordem do tipo', () => {
    const items = [createItem('paleto'), createItem('calca'), createItem('paleto')]
    expect(itemLabel(items[0], items)).toBe('Paletó 1')
    expect(itemLabel(items[2], items)).toBe('Paletó 2')
    expect(itemLabel(items[1], items)).toBe('Calça 1')
  })

  it('acessório leva só o nome', () => {
    const items = [createItem('lenco')]
    expect(itemLabel(items[0], items)).toBe('Lenço')
  })
})

describe('itemsReducer', () => {
  it('add acrescenta no fim e numera o conjunto por tipo', () => {
    let s = itemsReducer([], { type: 'add', tipo: 'paleto' })
    s = itemsReducer(s, { type: 'add', tipo: 'paleto' })
    expect(ofType(s, 'paleto').map((i) => i.conjunto)).toEqual([1, 2])
  })

  it('remove tira o item e renumera os seguintes', () => {
    let s = [createItem('paleto'), createItem('paleto'), createItem('paleto')]
    s = itemsReducer(s, { type: 'hydrate', items: s })
    s = itemsReducer(s, { type: 'remove', uid: s[0].uid })
    expect(s).toHaveLength(2)
    expect(s.map((i) => i.conjunto)).toEqual([1, 2])
  })

  it('update mescla campos só no item indicado', () => {
    const s0 = [createItem('camisa'), createItem('camisa')]
    const s = itemsReducer(s0, { type: 'update', uid: s0[1].uid, changes: { cor: 'Branca' } })
    expect(s.map((i) => i.cor)).toEqual(['', 'Branca'])
  })

  it('toggleType liga um acessório uma vez e desliga todos do tipo', () => {
    let s = itemsReducer([], { type: 'toggleType', tipo: 'gravata', on: true })
    s = itemsReducer(s, { type: 'toggleType', tipo: 'gravata', on: true })
    expect(ofType(s, 'gravata')).toHaveLength(1)
    s = itemsReducer(s, { type: 'toggleType', tipo: 'gravata', on: false })
    expect(s).toEqual([])
  })

  it('hydrate troca a lista inteira mantendo a ordem', () => {
    const items = [createItem('calca'), createItem('paleto')]
    const s = itemsReducer([createItem('gravata')], { type: 'hydrate', items })
    expect(s.map((i) => i.tipo)).toEqual(['calca', 'paleto'])
  })

  it('setSold liga venda só nos uids escolhidos', () => {
    const s0 = [createItem('paleto'), createItem('gravata')]
    const s = itemsReducer(s0, { type: 'setSold', uids: [s0[1].uid] })
    expect(s.map((i) => i.venda)).toEqual([false, true])
  })
})

describe('replicar cor e marca do paletó na calça', () => {
  const paletos = () => [
    createItem('paleto', { cor: 'Preto', marca: '3' }),
    createItem('paleto', { cor: 'Azul', marca: '4' }),
  ]

  it('suitSourceFor usa o paletó de mesmo índice, senão o primeiro', () => {
    const items = [...paletos(), createItem('calca'), createItem('calca'), createItem('calca')]
    const calcas = ofType(items, 'calca')
    expect(suitSourceFor(items, calcas[0]).cor).toBe('Preto')
    expect(suitSourceFor(items, calcas[1]).cor).toBe('Azul')
    expect(suitSourceFor(items, calcas[2]).cor).toBe('Preto')
    expect(suitSourceFor([calcas[0]], calcas[0])).toBeNull()
  })

  it('copySuitAttrs copia só cor e marca', () => {
    const calca = createItem('calca', { cintura: '88' })
    expect(copySuitAttrs(calca, paletos()[1])).toMatchObject({
      cor: 'Azul',
      marca: '4',
      cintura: '88',
    })
  })

  it('calça nova já vem com cor e marca do paletó correspondente', () => {
    let s = itemsReducer([], { type: 'hydrate', items: paletos() })
    s = itemsReducer(s, { type: 'add', tipo: 'calca' })
    s = itemsReducer(s, { type: 'add', tipo: 'calca' })
    expect(ofType(s, 'calca').map((c) => [c.cor, c.marca])).toEqual([
      ['Preto', '3'],
      ['Azul', '4'],
    ])
  })

  it('enquanto a calça não foi mexida, acompanha o paletó', () => {
    let s = itemsReducer([], { type: 'add', tipo: 'paleto' })
    s = itemsReducer(s, { type: 'add', tipo: 'calca' })
    const paleto = ofType(s, 'paleto')[0]
    s = itemsReducer(s, { type: 'update', uid: paleto.uid, changes: { cor: 'Cinza', marca: '7' } })
    expect(ofType(s, 'calca')[0]).toMatchObject({ cor: 'Cinza', marca: '7' })
  })

  it('depois que o atendente escolhe a cor da calça, ela não muda mais sozinha', () => {
    let s = itemsReducer([], { type: 'add', tipo: 'paleto' })
    s = itemsReducer(s, { type: 'add', tipo: 'calca' })
    const calca = ofType(s, 'calca')[0]
    s = itemsReducer(s, { type: 'update', uid: calca.uid, changes: { cor: 'Bege' } })
    const paleto = ofType(s, 'paleto')[0]
    s = itemsReducer(s, { type: 'update', uid: paleto.uid, changes: { cor: 'Preto', marca: '3' } })
    expect(ofType(s, 'calca')[0]).toMatchObject({ cor: 'Bege', marca: '' })
  })

  it('copyFromPaleto copia de novo e volta a acompanhar', () => {
    let s = itemsReducer([], { type: 'hydrate', items: paletos() })
    s = itemsReducer(s, { type: 'add', tipo: 'calca' })
    const calca = ofType(s, 'calca')[0]
    s = itemsReducer(s, { type: 'update', uid: calca.uid, changes: { cor: 'Bege' } })
    s = itemsReducer(s, { type: 'copyFromPaleto', uid: calca.uid })
    expect(ofType(s, 'calca')[0]).toMatchObject({ cor: 'Preto', marca: '3', seguePaleto: true })
  })

  it('carregar uma OS não reescreve calças já gravadas', () => {
    const items = [
      createItem('paleto', { cor: 'Preto', marca: '3' }),
      createItem('calca', { cor: 'Cinza', marca: '9', seguePaleto: false }),
    ]
    const s = itemsReducer([], { type: 'hydrate', items })
    expect(ofType(s, 'calca')[0]).toMatchObject({ cor: 'Cinza', marca: '9' })
  })
})

describe('remover ou renumerar paletó não reescreve a calça', () => {
  // Repro da revisão: Paletó 1 Preto/19, Paletó 2 Branco/sem marca, duas calças
  // que acompanham; remover o Paletó 1 trocava a Calça 1 para Branco.
  const montar = () => {
    let s = itemsReducer([], { type: 'add', tipo: 'paleto' })
    s = itemsReducer(s, { type: 'update', uid: ofType(s, 'paleto')[0].uid, changes: { cor: 'Preto', marca: '19' } })
    s = itemsReducer(s, { type: 'add', tipo: 'calca' })
    s = itemsReducer(s, { type: 'add', tipo: 'paleto' })
    s = itemsReducer(s, { type: 'update', uid: ofType(s, 'paleto')[1].uid, changes: { cor: 'Branco', marca: '' } })
    s = itemsReducer(s, { type: 'add', tipo: 'calca' })
    return s
  }

  it('cada calça nova copia o seu paletó', () => {
    const s = montar()
    expect(ofType(s, 'calca').map((c) => [c.cor, c.marca])).toEqual([
      ['Preto', '19'],
      ['Branco', ''],
    ])
  })

  it('remover o Paletó 1 mantém cor e marca da Calça 1', () => {
    let s = montar()
    s = itemsReducer(s, { type: 'remove', uid: ofType(s, 'paleto')[0].uid })
    expect(ofType(s, 'calca').map((c) => [c.cor, c.marca])).toEqual([
      ['Preto', '19'],
      ['Branco', ''],
    ])
  })

  it('a calça do paletó removido deixa de acompanhar qualquer paletó', () => {
    let s = montar()
    s = itemsReducer(s, { type: 'remove', uid: ofType(s, 'paleto')[0].uid })
    const paleto = ofType(s, 'paleto')[0]
    s = itemsReducer(s, { type: 'update', uid: paleto.uid, changes: { cor: 'Azul', marca: '7' } })
    expect(ofType(s, 'calca')[0]).toMatchObject({ cor: 'Preto', marca: '19', seguePaleto: false })
    // A Calça 2 continua ligada ao paletó em que nasceu.
    expect(ofType(s, 'calca')[1]).toMatchObject({ cor: 'Azul', marca: '7' })
  })

  it('desligar o tipo paletó não mexe nas calças', () => {
    let s = montar()
    s = itemsReducer(s, { type: 'toggleType', tipo: 'paleto', on: false })
    expect(ofType(s, 'calca').map((c) => [c.cor, c.marca])).toEqual([
      ['Preto', '19'],
      ['Branco', ''],
    ])
  })

  it('remover uma calça não mexe nas outras', () => {
    let s = montar()
    s = itemsReducer(s, { type: 'remove', uid: ofType(s, 'calca')[0].uid })
    expect(ofType(s, 'calca').map((c) => [c.cor, c.marca])).toEqual([['Branco', '']])
  })

  it('editar um paletó só mexe na calça ligada a ele', () => {
    let s = montar()
    s = itemsReducer(s, { type: 'update', uid: ofType(s, 'paleto')[1].uid, changes: { cor: 'Cinza' } })
    expect(ofType(s, 'calca').map((c) => c.cor)).toEqual(['Preto', 'Cinza'])
  })

  it('calça gravada com cor nunca é preenchida pelo paletó', () => {
    const items = [
      createItem('paleto', { cor: 'Preto', marca: '3' }),
      createItem('calca', { cor: 'Cinza', marca: '', seguePaleto: false }),
    ]
    let s = itemsReducer([], { type: 'hydrate', items })
    s = itemsReducer(s, { type: 'update', uid: ofType(s, 'paleto')[0].uid, changes: { marca: '8' } })
    expect(ofType(s, 'calca')[0]).toMatchObject({ cor: 'Cinza', marca: '' })
  })
})
