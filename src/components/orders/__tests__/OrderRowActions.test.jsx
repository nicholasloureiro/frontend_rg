import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import OrderRowActions from '../OrderRowActions'

const order = { id: 12, remaining_payment: 100 }

describe('OrderRowActions', () => {
  it('card mostra as ações com texto e a destrutiva por último', () => {
    render(<OrderRowActions order={order} phase="AGUARDANDO_RETIRADA" isAdmin={false} onAction={() => {}} />)
    const labels = screen.getAllByRole('button').map((b) => b.textContent)
    expect(labels).toEqual(['Retirada', 'Editar', 'Pagamento', 'Imprimir', 'Contrato', 'Recusar atendimento'])
  })

  it('OS com pagamento oferece Cancelar OS em vez de recusar', () => {
    const paid = { id: 13, advance_payment: '120.00', remaining_payment: 80 }
    render(<OrderRowActions order={paid} phase="EM_PRODUCAO" isAdmin={false} onAction={() => {}} />)
    expect(screen.getByRole('button', { name: 'Cancelar OS #13' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Recusar/ })).toBeNull()
  })

  it('finalizada não oferece Editar nem Cancelar', () => {
    render(<OrderRowActions order={order} phase="FINALIZADO" isAdmin={false} onAction={() => {}} />)
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Cancelar/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Imprimir da OS #12' })).toBeInTheDocument()
  })

  it('clique chama a ação sem abrir a OS por baixo', () => {
    const onAction = vi.fn()
    const onRowClick = vi.fn()
    render(
      <div onClick={onRowClick}>
        <OrderRowActions order={order} phase="EM_PRODUCAO" isAdmin={false} onAction={onAction} />
      </div>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Marcar produzida da OS #12' }))
    expect(onAction).toHaveBeenCalledWith('produzida', order, expect.anything())
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('tabela mostra só a ação principal e o resto em Mais', () => {
    const onAction = vi.fn()
    render(<OrderRowActions order={order} phase="AGUARDANDO_RETIRADA" isAdmin layout="table" onAction={onAction} />)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Retirada', 'Mais'])
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações da OS #12' }))
    const items = screen.getAllByRole('menuitem').map((m) => m.textContent)
    expect(items).toEqual(['Editar', 'Pagamento', 'Imprimir', 'Contrato', 'Alterar fase', 'Atendente', 'Recusar atendimento', 'Excluir'])
    fireEvent.click(screen.getByRole('menuitem', { name: 'Imprimir' }))
    expect(onAction).toHaveBeenCalledWith('imprimir', order, expect.anything())
  })
})
