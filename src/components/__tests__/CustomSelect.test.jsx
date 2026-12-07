import React, { useState } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CustomSelect from '../CustomSelect'
import { PALETO_NUMEROS, withPlaceholder } from '../../utils/osSizes'

const Harness = ({ options, onChange = () => {}, onFormEnter = () => {} }) => {
  const [value, setValue] = useState('')
  return (
    // Same bubbling path as the OS wizard: a keydown handler on an ancestor.
    <div onKeyDown={(e) => { if (e.key === 'Enter' && !e.defaultPrevented) onFormEnter() }}>
      <CustomSelect
        ariaLabel="Número do paletó"
        options={options}
        value={value}
        onChange={(v) => { setValue(v); onChange(v) }}
        placeholder="Selecione"
      />
      <input aria-label="próximo campo" />
    </div>
  )
}

const SHORT = [
  { value: 'a', label: 'Azul' },
  { value: 'p', label: 'Preto' },
  { value: 'c', label: 'Cinza' },
]

describe('CustomSelect pelo teclado', () => {
  it('é um combobox focável com nome em pt-BR', () => {
    render(<Harness options={SHORT} />)
    const box = screen.getByRole('combobox', { name: 'Número do paletó' })
    expect(box).toHaveAttribute('tabindex', '0')
    expect(box).toHaveAttribute('aria-expanded', 'false')
  })

  it('digitar "52" e Enter escolhe 52 (não 152 nem 520) e o foco volta ao controle', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onFormEnter = vi.fn()
    render(<Harness options={withPlaceholder(PALETO_NUMEROS, 'Selecione')} onChange={onChange} onFormEnter={onFormEnter} />)
    const box = screen.getByRole('combobox', { name: 'Número do paletó' })
    box.focus()
    await user.keyboard('52')
    expect(screen.getByLabelText('Buscar em Número do paletó')).toHaveValue('52')
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith('52')
    expect(onFormEnter).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Número do paletó: 52' })).toHaveFocus()
  })

  it('Enter no controle fechado abre a lista em vez de avançar a etapa', async () => {
    const user = userEvent.setup()
    const onFormEnter = vi.fn()
    render(<Harness options={SHORT} onFormEnter={onFormEnter} />)
    screen.getByRole('combobox').focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true')
    expect(onFormEnter).not.toHaveBeenCalled()
  })

  it('setas movem o destaque e Enter escolhe o destacado', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness options={SHORT} onChange={onChange} />)
    const box = screen.getByRole('combobox')
    box.focus()
    await user.keyboard('{ArrowDown}')
    expect(box).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Azul' }).id)
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{Enter}')
    expect(onChange).toHaveBeenCalledWith('p')
  })

  it('Esc fecha sem escolher e devolve o foco', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness options={withPlaceholder(PALETO_NUMEROS, 'Selecione')} onChange={onChange} />)
    const box = screen.getByRole('combobox', { name: 'Número do paletó' })
    box.focus()
    await user.keyboard('4{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
    expect(box).toHaveFocus()
  })

  it('lista curta também abre com a busca quando se digita', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness options={SHORT} onChange={onChange} />)
    screen.getByRole('combobox').focus()
    await user.keyboard('pr{Enter}')
    expect(onChange).toHaveBeenCalledWith('p')
  })

  it('o clique continua funcionando', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness options={SHORT} onChange={onChange} />)
    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: 'Cinza' }))
    expect(onChange).toHaveBeenCalledWith('c')
  })
})
