import React, { useReducer } from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ItemListStep from '../ItemListStep'
import AcessoriosStep from '../AcessoriosStep'
import { createItem, itemsReducer } from '../../../utils/osItems'

const options = {
  colorOptions: [
    { value: '', label: 'Selecione a cor' },
    { value: 'Preto', label: 'Preto' },
    { value: 'Azul', label: 'Azul' },
  ],
  brandOptions: [
    { value: '', label: 'Selecione uma marca' },
    { value: '3', label: 'Marca Três' },
    { value: '4', label: 'Marca Quatro' },
  ],
  loadingColors: false,
  loadingBrands: false,
}

// Real reducer, so the tests exercise the same transitions the page uses.
function Harness({ tipo, initial = [], showVenda = false, step }) {
  const Step = step || ItemListStep
  const [items, dispatch] = useReducer(itemsReducer, initial, (s) =>
    itemsReducer([], { type: 'hydrate', items: s }),
  )
  return (
    <>
      <Step tipo={tipo} title="Detalhes" items={items} dispatch={dispatch} showVenda={showVenda} options={options} />
      <pre data-testid="state">
        {JSON.stringify(
          items.map(({ tipo: t, cor, marca, extras, descricao, venda, conjunto, seguePaleto }) => ({
            t, cor, marca, extras, descricao, venda, conjunto, seguePaleto,
          })),
        )}
      </pre>
    </>
  )
}
const state = () => JSON.parse(screen.getByTestId('state').textContent)
const ofType = (t) => state().filter((i) => i.t === t)

describe('ItemListStep', () => {
  it('sem peças mostra o aviso e o botão de adicionar', () => {
    render(<Harness tipo="paleto" />)
    expect(screen.getByText('Nenhum paletó nesta OS.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Adicionar paletó' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Paletó \d/ })).not.toBeInTheDocument()
  })

  it('adiciona cartões numerados e troca o texto do botão', async () => {
    const user = userEvent.setup()
    render(<Harness tipo="paleto" />)
    await user.click(screen.getByRole('button', { name: 'Adicionar paletó' }))
    expect(screen.getByRole('heading', { name: 'Paletó 1' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar mais um paletó' }))
    expect(screen.getByRole('heading', { name: 'Paletó 2' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Paletó 2' })).toHaveFocus()
    expect(ofType('paleto').map((p) => p.conjunto)).toEqual([1, 2])
  })

  it('remove o cartão certo e renumera os demais', async () => {
    const user = userEvent.setup()
    render(
      <Harness
        tipo="camisa"
        initial={[createItem('camisa', { extras: 'A' }), createItem('camisa', { extras: 'B' })]}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Remover Camisa 1' }))
    expect(screen.queryByRole('heading', { name: 'Camisa 2' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Camisa 1' })).toBeInTheDocument()
    expect(ofType('camisa')).toEqual([expect.objectContaining({ extras: 'B', conjunto: 1 })])
  })

  it('edita só o cartão em que se digita', async () => {
    const user = userEvent.setup()
    render(<Harness tipo="paleto" initial={[createItem('paleto'), createItem('paleto')]} />)
    await user.type(screen.getByLabelText('Extras — Paletó 2'), 'lapela')
    expect(ofType('paleto').map((p) => p.extras)).toEqual(['', 'lapela'])
  })

  it('mostra "Vendido" por peça só quando pedido', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Harness tipo="paleto" initial={[createItem('paleto')]} />)
    expect(screen.queryByLabelText(/Vendido/)).not.toBeInTheDocument()
    unmount()
    render(<Harness tipo="paleto" showVenda initial={[createItem('paleto'), createItem('paleto')]} />)
    const cards = screen.getAllByRole('region')
    await user.click(within(cards[1]).getByLabelText(/Vendido/))
    expect(ofType('paleto').map((p) => p.venda)).toEqual([false, true])
  })
})

describe('regra de replicar cor e marca do paletó na calça', () => {
  const paletos = () => [
    createItem('paleto', { cor: 'Preto', marca: '3' }),
    createItem('paleto', { cor: 'Azul', marca: '4' }),
  ]

  it('calça adicionada já vem com cor e marca do paletó de mesmo número', async () => {
    const user = userEvent.setup()
    render(<Harness tipo="calca" initial={paletos()} />)
    await user.click(screen.getByRole('button', { name: 'Adicionar calça' }))
    await user.click(screen.getByRole('button', { name: 'Adicionar mais uma calça' }))
    expect(ofType('calca').map((c) => [c.cor, c.marca])).toEqual([
      ['Preto', '3'],
      ['Azul', '4'],
    ])
    expect(screen.getByText('Cor e marca acompanham o Paletó 2.')).toBeInTheDocument()
  })

  it('terceira calça sem paletó correspondente usa o primeiro', async () => {
    const user = userEvent.setup()
    render(
      <Harness
        tipo="calca"
        initial={[...paletos(), createItem('calca', { seguePaleto: false }), createItem('calca', { seguePaleto: false })]}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Adicionar mais uma calça' }))
    expect(ofType('calca')[2]).toMatchObject({ cor: 'Preto', marca: '3' })
  })

  it('o botão em cada calça copia de novo do paletó certo', async () => {
    const user = userEvent.setup()
    render(
      <Harness
        tipo="calca"
        initial={[
          ...paletos(),
          createItem('calca', { cor: 'Bege', seguePaleto: false }),
          createItem('calca', { cor: 'Bege', seguePaleto: false }),
        ]}
      />,
    )
    expect(screen.queryByText(/acompanham/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Usar cor e marca do Paletó 2 na Calça 2' }))
    expect(ofType('calca').map((c) => [c.cor, c.marca])).toEqual([
      ['Bege', ''],
      ['Azul', '4'],
    ])
    expect(screen.getByText('Cor e marca acompanham o Paletó 2.')).toBeInTheDocument()
  })

  it('sem paletó na OS não oferece o botão', () => {
    render(<Harness tipo="calca" initial={[createItem('calca')]} />)
    expect(screen.queryByRole('button', { name: /Usar cor e marca/ })).not.toBeInTheDocument()
  })

  it('escolher a cor da calça para de acompanhar o paletó', async () => {
    const user = userEvent.setup()
    render(<Harness tipo="calca" initial={paletos()} />)
    await user.click(screen.getByRole('button', { name: 'Adicionar calça' }))
    const card = screen.getByRole('region', { name: 'Calça 1' })
    await user.click(within(card).getByText('Preto'))
    await user.click(screen.getByText('Azul'))
    expect(ofType('calca')[0]).toMatchObject({ cor: 'Azul', seguePaleto: false })
    expect(screen.queryByText(/acompanham/)).not.toBeInTheDocument()
  })
})

describe('AcessoriosStep', () => {
  it('marcar um acessório libera os campos dele; desmarcar tira da OS', async () => {
    const user = userEvent.setup()
    render(<Harness step={AcessoriosStep} />)
    const descricao = screen.getByLabelText('Descrição da gravata')
    expect(descricao).toBeDisabled()
    await user.click(screen.getByLabelText('Gravata'))
    expect(descricao).toBeEnabled()
    await user.type(descricao, 'lisa')
    expect(state()).toEqual([expect.objectContaining({ t: 'gravata', descricao: 'lisa' })])
    await user.click(screen.getByLabelText('Gravata'))
    expect(state()).toEqual([])
  })

  it('em Aluguel + Venda cada acessório marcado tem "Vendido"', async () => {
    const user = userEvent.setup()
    render(<Harness step={AcessoriosStep} showVenda initial={[createItem('lenco')]} />)
    await user.click(screen.getByLabelText('Lenço vendido'))
    expect(state()[0]).toMatchObject({ t: 'lenco', venda: true })
    expect(screen.queryByLabelText('Gravata vendido')).not.toBeInTheDocument()
  })
})

describe('limite de texto dos campos livres', () => {
  it('Extras da peça aceita no máximo 1000 caracteres, como a coluna do servidor', () => {
    render(<Harness tipo="paleto" initial={[createItem('paleto')]} />)
    expect(screen.getByLabelText('Extras — Paletó 1')).toHaveAttribute('maxLength', '1000')
  })

  it('Descrição do acessório aceita no máximo 1000 caracteres', () => {
    render(<Harness step={AcessoriosStep} initial={[createItem('gravata')]} />)
    expect(screen.getByLabelText('Descrição da gravata')).toHaveAttribute('maxLength', '1000')
  })
})
