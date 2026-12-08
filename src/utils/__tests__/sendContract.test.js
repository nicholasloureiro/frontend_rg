import { describe, it, expect, vi } from 'vitest'
import { sendContractOnWhatsApp } from '../sendContract'

// "Enviar no WhatsApp": celular compartilha o PDF; computador baixa o PDF e
// abre o WhatsApp na conversa do cliente com a mensagem pronta.

const sheetProps = { orderId: 1207, contract: { clauses: [] } }
const build = vi.fn(async () => ({ blob: new Blob(['%PDF'], { type: 'application/pdf' }), fileName: 'contrato-os-1207.pdf' }))

const setup = ({ nav, opened = true } = {}) => {
  const download = vi.fn()
  const tab = opened ? {} : null
  const win = { open: vi.fn(() => tab) }
  const ui = {
    shareAfterTap: vi.fn(async (share) => share()),
    downloaded: vi.fn(async () => {}),
  }
  const run = () =>
    sendContractOnWhatsApp({ sheetProps, phone: '(34) 99999-8888', clientName: 'joão da silva', nav, win, build, download, ui })
  return { download, win, ui, run, tab }
}

const sharingNav = (share) => ({ canShare: () => true, share: vi.fn(share) })

describe('sendContractOnWhatsApp', () => {
  it('celular: compartilha o arquivo do contrato com a mensagem, sem baixar nada', async () => {
    const nav = sharingNav(async () => {})
    const { run, download, win } = setup({ nav })
    await expect(run()).resolves.toBe('shared')
    const [{ files, title, text }] = nav.share.mock.calls[0]
    expect(files[0].name).toBe('contrato-os-1207.pdf')
    expect(files[0].type).toBe('application/pdf')
    expect(title).toBe('Contrato da OS nº 1207')
    expect(text).toBe('Olá, João! Segue o contrato da sua locação (OS nº 1207) na Roupa de Gala.')
    expect(download).not.toHaveBeenCalled()
    expect(win.open).not.toHaveBeenCalled()
  })

  it('fechar a folha de compartilhar não é erro nem baixa o PDF', async () => {
    const nav = sharingNav(async () => {
      throw new DOMException('cancel', 'AbortError')
    })
    const { run, download } = setup({ nav })
    await expect(run()).resolves.toBe('cancelled')
    expect(download).not.toHaveBeenCalled()
  })

  it('sem o toque recente o navegador recusa: pede um toque e compartilha', async () => {
    let calls = 0
    const nav = sharingNav(async () => {
      calls += 1
      if (calls === 1) throw new DOMException('gesture', 'NotAllowedError')
    })
    const { run, ui, download } = setup({ nav })
    await expect(run()).resolves.toBe('shared')
    expect(ui.shareAfterTap).toHaveBeenCalledTimes(1)
    expect(nav.share).toHaveBeenCalledTimes(2)
    expect(download).not.toHaveBeenCalled()
  })

  it('computador: baixa o PDF, abre o wa.me do cliente e avisa para anexar', async () => {
    const { run, download, win, ui, tab } = setup({ nav: {} })
    await expect(run()).resolves.toBe('downloaded')
    expect(download).toHaveBeenCalledWith(expect.any(Blob), 'contrato-os-1207.pdf')
    expect(win.open).toHaveBeenCalledWith(
      'https://wa.me/5534999998888?text=' +
        encodeURIComponent('Olá, João! Segue o contrato da sua locação (OS nº 1207) na Roupa de Gala.'),
      '_blank',
    )
    // A aba do WhatsApp não controla a do sistema.
    expect(tab.opener).toBeNull()
    expect(ui.downloaded).toHaveBeenCalledWith(expect.objectContaining({ opened: true }))
  })

  it('pop-up bloqueado: o aviso traz o botão que abre o WhatsApp', async () => {
    const { run, win, ui } = setup({ nav: {}, opened: false })
    await run()
    const [{ opened, open }] = ui.downloaded.mock.calls[0]
    expect(opened).toBe(false)
    open()
    expect(win.open).toHaveBeenCalledTimes(2)
  })

  it('compartilhar falhou por outro motivo: cai no download', async () => {
    const nav = sharingNav(async () => {
      throw new TypeError('quebrou')
    })
    const { run, download } = setup({ nav })
    await expect(run()).resolves.toBe('downloaded')
    expect(download).toHaveBeenCalled()
  })

  it('cliente sem telefone: abre o WhatsApp para escolher o contato', async () => {
    const { win, download, ui } = setup({ nav: {} })
    await sendContractOnWhatsApp({ sheetProps, phone: '', clientName: '', nav: {}, win, build, download, ui })
    expect(win.open.mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/\?text=/)
  })

  it('PDF que não pode ser gerado: o erro sobe para a tela avisar', async () => {
    const { win, download, ui } = setup({ nav: {} })
    const failing = vi.fn(async () => {
      throw new Error('canvas')
    })
    await expect(
      sendContractOnWhatsApp({ sheetProps, phone: '', clientName: '', nav: {}, win, build: failing, download, ui }),
    ).rejects.toThrow('canvas')
    expect(win.open).not.toHaveBeenCalled()
  })
})
