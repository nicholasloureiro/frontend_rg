import { describe, it, expect, afterEach } from 'vitest'
import css from '../../styles/OrdemServico.css?raw'
import { buildPdfClone, pdfFileName, PDF_TARGET_SELECTOR } from '../pdfClone'

// The compound selector each PDF-only rule hangs from (text before the first
// descendant combinator), e.g. `#os-preview[data-pdf-target="true"]`.
const pdfRoots = [
  ...new Set(
    [...css.matchAll(/([^\s{},]*\[data-pdf-target="true"\])/g)].map((m) => m[1]),
  ),
]

const montarPreview = () => {
  const el = document.createElement('div')
  el.className = 'preview-card'
  el.id = 'os-preview'
  el.innerHTML = '<div class="item-card"></div><div class="contract-section"></div>'
  document.body.appendChild(el)
  return el
}

describe('buildPdfClone', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('o CSS tem regras exclusivas do PDF (sanidade do teste)', () => {
    expect(pdfRoots.length).toBeGreaterThan(0)
  })

  it('a cópia casa com todas as regras exclusivas do PDF em OrdemServico.css', () => {
    const clone = buildPdfClone(montarPreview())
    for (const root of pdfRoots) {
      expect(clone.matches(root), root).toBe(true)
    }
  })

  it('as regras descendentes alcançam os filhos da cópia', () => {
    const host = document.createElement('div')
    host.appendChild(buildPdfClone(montarPreview()))
    document.body.appendChild(host)
    for (const root of pdfRoots) {
      expect(host.querySelector(`${root} .item-card`), root).not.toBeNull()
    }
  })

  it('a cópia é a única marcada, para o onclone não pegar o preview da tela', () => {
    const original = montarPreview()
    const host = document.createElement('div')
    host.appendChild(buildPdfClone(original))
    document.body.appendChild(host)
    const marcados = document.querySelectorAll(PDF_TARGET_SELECTOR)
    expect(marcados).toHaveLength(1)
    expect(marcados[0]).not.toBe(original)
    expect(original.hasAttribute('data-pdf-target')).toBe(false)
  })

  it('fixa a largura de 800px na cópia', () => {
    const clone = buildPdfClone(montarPreview())
    expect(clone.style.width).toBe('800px')
  })
})

describe('pdfFileName', () => {
  it('usa o dia de São Paulo, não o UTC (depois das 21h ainda é hoje)', () => {
    // 2026-12-05 23:30 em São Paulo = 2026-12-06 02:30 UTC
    expect(pdfFileName(42, new Date('2026-12-06T02:30:00Z'))).toBe('OS_42_2026-12-05.pdf')
  })

  it('sem id usa "Nova"', () => {
    expect(pdfFileName(undefined, new Date('2026-12-05T15:00:00Z'))).toBe('OS_Nova_2026-12-05.pdf')
  })
})
