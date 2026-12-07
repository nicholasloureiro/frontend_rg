import { describe, it, expect } from 'vitest'
import {
  parseLocalDate,
  formatDateBR,
  formatTimeBR,
  todaySaoPaulo,
  isBeforeToday,
  daysSince,
  formatMonthLabel,
} from '../dateTime'

describe('parseLocalDate', () => {
  it('lê "YYYY-MM-DD" como dia local (new Date() puro volta um dia no Brasil)', () => {
    const d = parseLocalDate('2026-12-05')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(11)
    expect(d.getDate()).toBe(5)
    expect(d.getHours()).toBe(0)
  })

  it('ignora a parte de hora de um ISO completo', () => {
    expect(parseLocalDate('2026-12-05T23:59:00Z').getDate()).toBe(5)
  })

  it('ISO com fuso vira o dia de São Paulo (01:00Z do dia 5 ainda é dia 4 na loja)', () => {
    expect(parseLocalDate('2026-12-05T01:00:00Z').getDate()).toBe(4)
    expect(parseLocalDate('2026-12-05T10:00:00-03:00').getDate()).toBe(5)
  })

  it('aceita Date e devolve cópia', () => {
    const original = new Date(2026, 0, 2)
    const copia = parseLocalDate(original)
    expect(copia).not.toBe(original)
    expect(copia.getTime()).toBe(original.getTime())
  })

  it.each([[null], [undefined], [''], ['abc'], ['2026-13-40']])(
    'devolve null para %j',
    (v) => {
      expect(parseLocalDate(v)).toBeNull()
    },
  )
})

describe('formatDateBR', () => {
  it('formata como dd/mm/aaaa sem perder um dia', () => {
    expect(formatDateBR('2026-12-05')).toBe('05/12/2026')
    expect(formatDateBR(new Date(2026, 0, 9))).toBe('09/01/2026')
  })

  it.each([[null], [''], ['abc']])('mostra travessão para %j', (v) => {
    expect(formatDateBR(v)).toBe('—')
  })
})

describe('formatTimeBR', () => {
  it('corta os segundos', () => {
    expect(formatTimeBR('14:32:10')).toBe('14:32')
    expect(formatTimeBR('09:05')).toBe('09:05')
    expect(formatTimeBR('14:32:10.123456')).toBe('14:32')
  })

  it('completa a hora de um dígito ("9:05" → "09:05")', () => {
    expect(formatTimeBR('9:05')).toBe('09:05')
    expect(formatTimeBR('9:05:30')).toBe('09:05')
  })

  it('converte ISO com fuso para o horário de São Paulo', () => {
    expect(formatTimeBR('2026-11-30T17:32:10Z')).toBe('14:32')
  })

  it.each([[null], [undefined], [''], ['abc']])('mostra travessão para %j', (v) => {
    expect(formatTimeBR(v)).toBe('—')
  })
})

describe('todaySaoPaulo', () => {
  it('usa o dia de São Paulo, não o UTC', () => {
    // 01/12 às 02:00 UTC ainda é 30/11 às 23:00 em São Paulo
    expect(todaySaoPaulo(new Date('2026-12-01T02:00:00Z'))).toBe('2026-11-30')
    expect(todaySaoPaulo(new Date('2026-12-01T03:30:00Z'))).toBe('2026-12-01')
  })

  it('devolve YYYY-MM-DD', () => {
    expect(todaySaoPaulo()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('isBeforeToday', () => {
  const agora = new Date('2026-11-30T15:00:00Z')

  it('hoje não é passado', () => {
    expect(isBeforeToday('2026-11-30', agora)).toBe(false)
  })

  it('ontem é passado', () => {
    expect(isBeforeToday('2026-11-29', agora)).toBe(true)
  })

  it('amanhã não é passado', () => {
    expect(isBeforeToday('2026-12-01', agora)).toBe(false)
  })

  it('aceita Date local', () => {
    expect(isBeforeToday(new Date(2026, 10, 29), agora)).toBe(true)
  })

  it('vazio não é passado', () => {
    expect(isBeforeToday(null, agora)).toBe(false)
  })
})

describe('daysSince', () => {
  // 2026-11-30 às 22h em São Paulo já é 01/12 em UTC: o dia que conta é o da loja.
  const agora = new Date('2026-12-01T01:00:00Z')

  it('conta os dias de calendário de São Paulo desde a data', () => {
    expect(daysSince('2026-11-30', agora)).toBe(0)
    expect(daysSince('2026-11-29', agora)).toBe(1)
    expect(daysSince('2026-11-28', agora)).toBe(2)
    expect(daysSince('2026-12-02', agora)).toBe(-2)
  })

  it('atravessa mês e horário de verão sem errar por um', () => {
    expect(daysSince('2026-10-31', new Date('2026-11-02T15:00:00Z'))).toBe(2)
  })

  it('sem data não há contagem', () => {
    expect(daysSince(null, agora)).toBe(null)
    expect(daysSince('ontem', agora)).toBe(null)
  })
})

describe('formatMonthLabel', () => {
  it.each([
    ['2026-11', 'nov/26'],
    ['2026-01', 'jan/26'],
    ['2025-03', 'mar/25'],
    ['2026-11-15', 'nov/26'],
  ])('%s vira %s', (entrada, esperado) => {
    expect(formatMonthLabel(entrada)).toBe(esperado)
  })

  it.each([[null], [''], ['2026-13']])('devolve vazio para %j', (v) => {
    expect(formatMonthLabel(v)).toBe('')
  })
})
