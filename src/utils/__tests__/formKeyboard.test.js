import { describe, it, expect, afterEach } from 'vitest'
import { shouldSkipEnterAdvance } from '../formKeyboard'

const mount = (html) => {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.appendChild(host)
  return host
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('shouldSkipEnterAdvance', () => {
  it('não pula Enter num input comum', () => {
    const host = mount('<div class="form-group"><input id="nome" /></div>')
    expect(shouldSkipEnterAdvance(host.querySelector('#nome'))).toBe(false)
  })

  it('pula Enter num botão (Enter aciona o próprio botão, ex.: "Adicionar mais um paletó")', () => {
    const host = mount('<button type="button" id="add">Adicionar</button>')
    expect(shouldSkipEnterAdvance(host.querySelector('#add'))).toBe(true)
  })

  it('pula Enter em textarea (Enter é quebra de linha)', () => {
    const host = mount('<textarea id="obs"></textarea>')
    expect(shouldSkipEnterAdvance(host.querySelector('#obs'))).toBe(true)
  })

  it('pula Enter dentro do container do CustomSelect', () => {
    const host = mount(
      '<div class="custom-select-container"><div class="custom-select-control" id="ctl"></div></div>',
    )
    expect(shouldSkipEnterAdvance(host.querySelector('#ctl'))).toBe(true)
  })

  it('pula Enter na busca do CustomSelect renderizada no portal', () => {
    const host = mount(
      '<div class="custom-select-portal-wrapper"><div class="custom-select-menu"><input class="custom-select-search" id="busca" /></div></div>',
    )
    expect(shouldSkipEnterAdvance(host.querySelector('#busca'))).toBe(true)
  })

  it('pula Enter em combobox/listbox de terceiros', () => {
    const host = mount('<div role="listbox"><div id="opt"></div></div>')
    expect(shouldSkipEnterAdvance(host.querySelector('#opt'))).toBe(true)
  })

  it('o seletor antigo ".custom-select" não existe no componente', () => {
    const host = mount('<div class="custom-select"><input id="x" /></div>')
    expect(shouldSkipEnterAdvance(host.querySelector('#x'))).toBe(false)
  })

  it('pula quando não há alvo', () => {
    expect(shouldSkipEnterAdvance(null)).toBe(true)
  })
})

describe('shouldSkipEnterAdvance com o CustomSelect focado e fechado', () => {
  it('pula Enter no controle combobox (Enter abre o select, não avança a etapa)', () => {
    const host = mount('<div role="combobox" tabindex="0" aria-expanded="false" id="ctl">52</div>')
    expect(shouldSkipEnterAdvance(host.querySelector('#ctl'))).toBe(true)
  })

  it('pula Enter numa opção do listbox no portal', () => {
    const host = mount(
      '<div class="custom-select-portal-wrapper"><div role="listbox"><div role="option" id="op">52</div></div></div>',
    )
    expect(shouldSkipEnterAdvance(host.querySelector('#op'))).toBe(true)
  })
})
