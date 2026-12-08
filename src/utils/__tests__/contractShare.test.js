import { describe, it, expect } from 'vitest'
import {
  contractFileName,
  shareErrorOutcome,
  shareMode,
  whatsappMessage,
  whatsappPhone,
  whatsappUrl,
} from '../contractShare'

describe('contractFileName', () => {
  it('contrato-os-<nº>.pdf', () => {
    expect(contractFileName(1207)).toBe('contrato-os-1207.pdf')
    expect(contractFileName('1207')).toBe('contrato-os-1207.pdf')
  })

  it('OS ainda sem número não inventa um', () => {
    expect(contractFileName(undefined)).toBe('contrato-os.pdf')
    expect(contractFileName('')).toBe('contrato-os.pdf')
  })

  it('nada além de letras, números e hífen vai para o nome do arquivo', () => {
    expect(contractFileName('12/07 ..')).toBe('contrato-os-1207.pdf')
  })
})

describe('whatsappPhone (número para o wa.me: só dígitos, com 55)', () => {
  it.each([
    ['(34) 99999-8888', '5534999998888'],
    ['+5534999998888', '5534999998888'],
    ['5534999998888', '5534999998888'],
    ['3433334444', '553433334444'],
    // Estrangeiro escolhido na bandeira mantém o país dele.
    ['+351912345678', '351912345678'],
  ])('%s → %s', (entrada, esperado) => {
    expect(whatsappPhone(entrada)).toBe(esperado)
  })

  it.each([[''], [null], [undefined], ['99999-8888'], ['abc']])('%s não é número de WhatsApp: vazio', (entrada) => {
    expect(whatsappPhone(entrada)).toBe('')
  })
})

describe('whatsappMessage', () => {
  it('cumprimenta pelo primeiro nome e cita a OS', () => {
    expect(whatsappMessage({ orderId: 1207, clientName: 'joão da silva' })).toBe(
      'Olá, João! Segue o contrato da sua locação (OS nº 1207) na Roupa de Gala.',
    )
  })

  it('sem nome nem número não deixa buracos', () => {
    expect(whatsappMessage({})).toBe('Olá! Segue o contrato da sua locação na Roupa de Gala.')
  })
})

describe('whatsappUrl', () => {
  it('com telefone abre a conversa do cliente com o texto pronto', () => {
    expect(whatsappUrl({ phone: '(34) 99999-8888', text: 'Olá, João! OS nº 1' })).toBe(
      'https://wa.me/5534999998888?text=Ol%C3%A1%2C%20Jo%C3%A3o!%20OS%20n%C2%BA%201',
    )
  })

  it('sem telefone abre o WhatsApp para escolher o contato', () => {
    expect(whatsappUrl({ phone: '', text: 'Oi' })).toBe('https://wa.me/?text=Oi')
  })
})

describe('shareMode (compartilhar o arquivo ou baixar)', () => {
  const file = { name: 'contrato-os-1.pdf' }

  it('celular que compartilha arquivos: compartilha', () => {
    const nav = { canShare: ({ files }) => files[0] === file, share: () => {} }
    expect(shareMode(nav, file)).toBe('share')
  })

  it('navegador sem Web Share, ou que não compartilha arquivos: baixa', () => {
    expect(shareMode({}, file)).toBe('download')
    expect(shareMode(undefined, file)).toBe('download')
    expect(shareMode({ canShare: () => false, share: () => {} }, file)).toBe('download')
    expect(shareMode({ canShare: () => true }, file)).toBe('download')
  })

  it('canShare que lança erro conta como não suportado', () => {
    const nav = {
      canShare: () => {
        throw new TypeError('bad')
      },
      share: () => {},
    }
    expect(shareMode(nav, file)).toBe('download')
  })
})

describe('shareErrorOutcome', () => {
  it('fechar a folha de compartilhar não é erro', () => {
    expect(shareErrorOutcome(new DOMException('cancel', 'AbortError'))).toBe('cancelled')
  })

  it('sem o toque do usuário (o PDF demorou) pede um segundo toque', () => {
    expect(shareErrorOutcome(new DOMException('gesture', 'NotAllowedError'))).toBe('needs-gesture')
  })

  it('qualquer outra falha cai no download', () => {
    expect(shareErrorOutcome(new TypeError('x'))).toBe('failed')
    expect(shareErrorOutcome(undefined)).toBe('failed')
  })
})
