import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import OrderSearchBox from '../OrderSearchBox'

describe('OrderSearchBox', () => {
  it('digitar não avisa a lista; Enter envia o texto', () => {
    const onSubmit = vi.fn()
    render(<OrderSearchBox value="" onSubmit={onSubmit} />)
    const input = screen.getByRole('searchbox', { name: 'Buscar OS' })
    fireEvent.change(input, { target: { value: '  silva ' } })
    expect(onSubmit).not.toHaveBeenCalled()
    fireEvent.submit(input.closest('form'))
    expect(onSubmit).toHaveBeenCalledWith('silva')
  })

  it('botão Buscar também envia', () => {
    const onSubmit = vi.fn()
    render(<OrderSearchBox value="" onSubmit={onSubmit} />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    expect(onSubmit).toHaveBeenCalledWith('12')
  })

  it('limpar apaga o campo e a busca aplicada', () => {
    const onSubmit = vi.fn()
    render(<OrderSearchBox value="silva" onSubmit={onSubmit} />)
    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }))
    expect(onSubmit).toHaveBeenCalledWith('')
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('acompanha a busca quando a URL muda por fora', () => {
    const { rerender } = render(<OrderSearchBox value="ana" onSubmit={() => {}} />)
    rerender(<OrderSearchBox value="bia" onSubmit={() => {}} />)
    expect(screen.getByRole('searchbox')).toHaveValue('bia')
  })
})
