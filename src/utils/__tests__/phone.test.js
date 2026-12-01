import { describe, it, expect } from 'vitest'
import { phoneToApi, toPhoneInputValue, PHONE_INPUT_PROPS } from '../phone'

// Round-2 H8: a phone typed without +55 became a Spanish number in Triagem
// ("34 99999-0902" → +34…), and opening the OS and saving dropped the DDD
// ("34900000902" → "55900000902"). The shop is in Brazil: any number without a
// country code is Brazilian, and the DDD survives every save and reload.

describe('phoneToApi (o que vai para a API: 55 + DDD + número)', () => {
  it.each([
    ['34999990000', '5534999990000'],
    ['(34) 99999-0000', '5534999990000'],
    ['34 99999-0000', '5534999990000'],
    ['3433334444', '553433334444'],
    ['+55 34 99999-0000', '5534999990000'],
    ['+5534999990000', '5534999990000'],
    ['5534999990000', '5534999990000'],
    ['553433334444', '553433334444'],
    // DDD 55 (Santa Maria/RS) não pode ser confundido com o código do país.
    ['55999990000', '5555999990000'],
    ['5555999990000', '5555999990000'],
    // Zero de operadora/tronco antes do DDD.
    ['034999990000', '5534999990000'],
    // Colado com +55 num campo que já punha +55: o país não pode dobrar.
    ['+555534999990000', '5534999990000'],
  ])('%s vira %s', (entrada, esperado) => {
    expect(phoneToApi(entrada)).toBe(esperado)
  })

  it('número estrangeiro escolhido na bandeira guarda o + para não virar brasileiro ao recarregar', () => {
    expect(phoneToApi('+14155552671')).toBe('+14155552671')
    expect(phoneToApi('+351912345678')).toBe('+351912345678')
  })

  it.each([[null], [undefined], [''], ['   '], ['+']])('vazio fica vazio (%j)', (v) => {
    expect(phoneToApi(v)).toBe('')
  })
})

describe('toPhoneInputValue (o que o campo recebe: E.164)', () => {
  it.each([
    ['5534999990000', '+5534999990000'],
    ['+5534999990000', '+5534999990000'],
    ['34999990000', '+5534999990000'],
    ['3433334444', '+553433334444'],
    ['55999990000', '+5555999990000'],
    ['+14155552671', '+14155552671'],
    // Gravado errado pela triagem antiga (DDD lido como país +34): o DDD volta.
    ['34900000902', '+5534900000902'],
  ])('%s vira %s', (entrada, esperado) => {
    expect(toPhoneInputValue(entrada)).toBe(esperado)
  })

  it.each([[null], [undefined], ['']])('devolve vazio para %j', (v) => {
    expect(toPhoneInputValue(v)).toBe('')
  })

  it('ida e volta nunca perde o DDD', () => {
    for (const typed of ['34999990000', '(34) 99999-0000', '+55 34 99999-0000', '55999990000']) {
      const stored = phoneToApi(typed)
      expect(phoneToApi(toPhoneInputValue(stored))).toBe(stored)
      expect(stored.slice(2, 4)).toMatch(/^(34|55)$/)
    }
  })
})

describe('PHONE_INPUT_PROPS (mesmo campo em Triagem, OS, Clientes e Funcionários)', () => {
  it('começa no Brasil e lê o que se digita como número nacional', () => {
    expect(PHONE_INPUT_PROPS.defaultCountry).toBe('BR')
    // `international` fazia "34…" virar o código +34 da Espanha.
    expect(PHONE_INPUT_PROPS.international).toBeUndefined()
  })
})
