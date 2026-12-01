import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Swal from 'sweetalert2'

// The edit used to go through register/, which created a second person with
// the typed CPF; the follow-up update-cpf then got 409 and the screen still
// said "Cliente atualizado!". A refused CPF must stop the save and say whose
// CPF it is, in the server's pt-BR words.

const mocks = vi.hoisted(() => ({
  listarTodos: vi.fn(),
  criar: vi.fn(),
  atualizar: vi.fn(),
  atualizarCPF: vi.fn(),
  user: { person: { id: 1, name: 'admin', person_type: { type: 'ADMINISTRADOR' } } },
}))

vi.mock('../../services/clientService', () => ({
  clientService: {
    listarTodos: mocks.listarTodos,
    criar: mocks.criar,
    atualizar: mocks.atualizar,
    atualizarCPF: mocks.atualizarCPF,
    excluir: vi.fn(),
  },
}))
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user }) }))
vi.mock('../../components/Header', () => ({ default: ({ nomeHeader }) => <h1>{nomeHeader}</h1> }))
vi.mock('sweetalert2', () => {
  const fire = vi.fn(() => Promise.resolve({}))
  return { default: { fire, mixin: () => ({ fire }) } }
})

import Clientes from '../Clientes'

const cliente77 = {
  id: 77,
  name: 'CLIENTE EDIT SC5E1',
  cpf: '90079611010',
  cpf_formatted: '900.796.110-10',
  has_cpf: true,
  is_infant: false,
  phone: '5534999998888',
  email: '',
  address: null,
}

const conflito = (nome, id) => {
  const err = new Error('Request failed with status code 409')
  err.response = {
    status: 409,
    data: {
      error: `CPF já cadastrado para ${nome}. Use o cadastro existente ou corrija o CPF.`,
      code: 'cpf_ja_cadastrado',
      person: { id, name: nome },
    },
  }
  return err
}

const firedWith = () => vi.mocked(Swal.fire).mock.calls.map(([opts]) => opts)

const renderTela = async () => {
  render(
    <MemoryRouter>
      <Clientes />
    </MemoryRouter>
  )
  await screen.findAllByText(/CLIENTE EDIT SC5E1/i)
}

const abrirEdicao = async () => {
  await userEvent.click(screen.getAllByRole('button', { name: /editar/i })[0])
  await waitFor(() => expect(screen.getByLabelText('CPF *')).toHaveValue('900.796.110-10'))
}

const trocarCpf = async (cpf) => {
  const campo = screen.getByLabelText('CPF *')
  await userEvent.clear(campo)
  await userEvent.type(campo, cpf)
}

const salvar = () => userEvent.click(screen.getByRole('button', { name: /salvar|atualizar/i }))

beforeEach(() => {
  mocks.user = { person: { id: 1, name: 'admin', person_type: { type: 'ADMINISTRADOR' } } }
  mocks.listarTodos.mockReset().mockResolvedValue({ clients: [cliente77], page: 1, total_pages: 1 })
  mocks.criar.mockReset().mockResolvedValue({ success: true })
  mocks.atualizar.mockReset().mockResolvedValue({ success: true })
  mocks.atualizarCPF.mockReset().mockResolvedValue({ success: true })
  vi.mocked(Swal.fire).mockClear()
})

describe('Clientes: editar o CPF', () => {
  it('admin troca para um CPF livre: muda o CPF do mesmo cliente, sem criar outro', async () => {
    await renderTela()
    await abrirEdicao()
    await trocarCpf('90079611109')
    await salvar()

    await waitFor(() => expect(firedWith().some((o) => o.title === 'Cliente atualizado!')).toBe(true))
    expect(mocks.atualizarCPF).toHaveBeenCalledWith(77, '90079611109')
    expect(mocks.atualizar).toHaveBeenCalledWith(77, expect.objectContaining({ nome: 'CLIENTE EDIT SC5E1' }))
    expect(mocks.atualizar.mock.calls[0][1]).not.toHaveProperty('cpf')
    expect(mocks.criar).not.toHaveBeenCalled()
  })

  it('CPF de outra pessoa: recusa com o nome do dono e não salva nada', async () => {
    mocks.atualizarCPF.mockRejectedValue(conflito('ALBERTO FICTICIO DA SILVA', 9))
    await renderTela()
    await abrirEdicao()
    await trocarCpf('90000010138')
    await salvar()

    await waitFor(() => expect(firedWith().some((o) => o.icon === 'error')).toBe(true))
    const erro = firedWith().find((o) => o.icon === 'error')
    expect(erro.text).toBe('CPF já cadastrado para ALBERTO FICTICIO DA SILVA. Use o cadastro existente ou corrija o CPF.')
    expect(firedWith().some((o) => o.title === 'Cliente atualizado!')).toBe(false)
    expect(mocks.atualizar).not.toHaveBeenCalled()
    expect(mocks.criar).not.toHaveBeenCalled()
    // The form stays open with the typed CPF so the attendant can correct it.
    expect(screen.getByLabelText('CPF *')).toHaveValue('900.000.101-38')
  })

  it('CPF trocado mas os dados recusados: diz que o CPF mudou e não troca de novo ao repetir', async () => {
    const recusa = new Error('Request failed with status code 400')
    recusa.response = { status: 400, data: { error: 'Informe a cidade do endereço.' } }
    mocks.atualizar.mockRejectedValueOnce(recusa)
    await renderTela()
    await abrirEdicao()
    await trocarCpf('90079611109')
    await salvar()

    await waitFor(() => expect(firedWith().some((o) => o.icon === 'error')).toBe(true))
    expect(firedWith().find((o) => o.icon === 'error').text).toBe(
      'O CPF foi alterado, mas os demais dados não foram salvos. Informe a cidade do endereço.'
    )
    await salvar()
    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledTimes(2))
    expect(mocks.atualizarCPF).toHaveBeenCalledTimes(1)
  })

  it('CPF sem mudança: só edita os dados, sem chamar update-cpf', async () => {
    await renderTela()
    await abrirEdicao()
    await salvar()

    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledWith(77, expect.any(Object)))
    expect(mocks.atualizarCPF).not.toHaveBeenCalled()
    expect(mocks.criar).not.toHaveBeenCalled()
  })

  it('atendente edita pelo id e nunca toca no CPF', async () => {
    mocks.user = { person: { id: 2, name: 'att', person_type: { type: 'ATENDENTE' } } }
    await renderTela()
    await abrirEdicao()
    expect(screen.getByLabelText('CPF *')).toBeDisabled()
    await salvar()

    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledWith(77, expect.any(Object)))
    expect(mocks.atualizarCPF).not.toHaveBeenCalled()
    expect(mocks.criar).not.toHaveBeenCalled()
  })

  it('cliente sem CPF (bebê) mostra o campo vazio, não o identificador interno', async () => {
    mocks.listarTodos.mockResolvedValue({
      clients: [{ ...cliente77, cpf: 'CRIANCA-77', cpf_formatted: '', has_cpf: false, is_infant: true }],
      page: 1,
      total_pages: 1,
    })
    await renderTela()
    await userEvent.click(screen.getAllByRole('button', { name: /editar/i })[0])
    await waitFor(() => expect(screen.getByLabelText('Nome Completo *')).toHaveValue('Cliente Edit Sc5e1'))
    expect(screen.getByLabelText('CPF *')).toHaveValue('')
    await salvar()
    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalled())
    expect(mocks.atualizarCPF).not.toHaveBeenCalled()
  })
})

describe('Clientes: cadastrar com CPF existente', () => {
  it('mostra a mensagem do servidor em pt-BR com o nome do dono', async () => {
    mocks.criar.mockRejectedValue(conflito('ALBERTO FICTICIO DA SILVA', 9))
    await renderTela()
    await userEvent.type(screen.getByLabelText('Nome Completo *'), 'DUPLICADO X')
    await userEvent.type(screen.getByLabelText('CPF *'), '90000010138')
    // Typed without +55 (as copied from WhatsApp): the DDD must reach the API (round-2 H8).
    await userEvent.type(screen.getByLabelText('Telefone *'), '34999998888')
    await userEvent.click(screen.getByRole('button', { name: /cadastrar|salvar/i }))

    await waitFor(() => expect(firedWith().some((o) => o.icon === 'error')).toBe(true))
    expect(mocks.criar.mock.calls[0][0]).toMatchObject({ telefone: '5534999998888' })
    const erro = firedWith().find((o) => o.icon === 'error')
    expect(erro.text).toBe('CPF já cadastrado para ALBERTO FICTICIO DA SILVA. Use o cadastro existente ou corrija o CPF.')
    expect(erro.text).not.toMatch(/Request failed/)
  })
})
