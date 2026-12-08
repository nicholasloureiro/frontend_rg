import { describe, it, expect } from 'vitest'
import {
  TABS,
  tabByKey,
  isReadOnly,
  isLateInPhase,
  LATE_TOLERANCE_DAYS,
  actionsFor,
  canLinkEvent,
  bulkActionsFor,
  phaseLabel,
  phaseClassName,
  tabName,
} from '../orderPhase'

// 2026-12-10 at noon in São Paulo
const NOW = new Date('2026-12-10T15:00:00Z')
const ids = (actions) => actions.map((a) => a.id)

describe('TABS', () => {
  it('lista as oito abas na ordem do balcão, Canceladas entre Recusadas e Finalizadas', () => {
    expect(TABS.map((t) => t.key)).toEqual([
      'PENDENTE',
      'EM_PRODUCAO',
      'AGUARDANDO_RETIRADA',
      'AGUARDANDO_DEVOLUCAO',
      'ATRASADO',
      'RECUSADA',
      'CANCELADA',
      'FINALIZADO',
    ])
    expect(tabByKey('CANCELADA').empty).toBe('Nenhuma OS cancelada.')
  })

  it('tabByKey devolve undefined para fase desconhecida', () => {
    expect(tabByKey('EM_PRODUCAO').label).toBe('EM PRODUÇÃO')
    expect(tabByKey('XPTO')).toBeUndefined()
  })

  it('toda aba tem texto de lista vazia em pt-BR, sem o enum', () => {
    for (const tab of TABS) {
      expect(tab.empty).toMatch(/^Nenhuma OS/)
      expect(tab.empty).not.toContain('_')
    }
  })
})

describe('tabName', () => {
  it('nome da aba como se escreve numa frase', () => {
    expect(tabName('ATRASADO')).toBe('Atrasadas')
    expect(tabName('EM_PRODUCAO')).toBe('Em produção')
    expect(tabName('AGUARDANDO_DEVOLUCAO')).toBe('Aguardando devolução')
    expect(tabName('XPTO')).toBe('')
  })
})

describe('isReadOnly', () => {
  it('finalizada, recusada ou cancelada é somente leitura', () => {
    expect(isReadOnly({ data_finalizado: '2026-12-01' })).toBe(true)
    expect(isReadOnly({ data_recusa: '2026-12-01' })).toBe(true)
    expect(isReadOnly({ data_cancelamento: '2026-12-01' })).toBe(true)
  })

  it('as demais podem ser editadas', () => {
    expect(isReadOnly({ data_finalizado: null, data_recusa: null })).toBe(false)
    expect(isReadOnly(null)).toBe(false)
  })

  // Round 2: the API refuses (403) a non-admin save on these phases. An order moved
  // there by "Alterar fase" may lack the closing date, so the phase counts too.
  it('a fase fechada também conta, da OS ou da lista', () => {
    expect(isReadOnly({ phase: 'FINALIZADO' })).toBe(true)
    expect(isReadOnly({ phase: 'RECUSADA' })).toBe(true)
    expect(isReadOnly({ phase: 'CANCELADA' })).toBe(true)
    expect(isReadOnly({}, 'FINALIZADO')).toBe(true)
    expect(isReadOnly(null, 'CANCELADA')).toBe(true)
    expect(isReadOnly({ phase: 'EM_PRODUCAO' })).toBe(false)
    expect(isReadOnly({}, 'ATRASADO')).toBe(false)
  })
})

describe('isLateInPhase', () => {
  // NOW = 10/12: 09/12 (ontem) ainda está na tolerância; 08/12 (anteontem) já é atraso.
  it('tolerância de um dia, igual à do backend', () => {
    expect(LATE_TOLERANCE_DAYS).toBe(1)
  })

  it('aguardando devolução: devolução de ontem ainda não é atraso', () => {
    const order = { devolucao_date: '2026-12-09', retirada_date: '2026-12-01', esta_atrasada: false }
    expect(isLateInPhase(order, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(false)
  })

  it('aguardando devolução: devolução de anteontem é atraso', () => {
    const order = { devolucao_date: '2026-12-08', retirada_date: '2026-12-01' }
    expect(isLateInPhase(order, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(true)
  })

  it('aguardando devolução: retirada atrasada no passado não marca atraso', () => {
    // esta_atrasada stays true after a late pickup; the order is on time now.
    const order = { devolucao_date: '2026-12-12', retirada_date: '2026-12-01', esta_atrasada: true }
    expect(isLateInPhase(order, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(false)
  })

  it('aguardando devolução: já devolvida não está atrasada', () => {
    const order = { devolucao_date: '2026-12-01', data_devolvido: '2026-12-02' }
    expect(isLateInPhase(order, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(false)
  })

  it('aguardando devolução sem data de devolução: o evento decide, com a mesma tolerância', () => {
    expect(isLateInPhase({ devolucao_date: null, event_date: '2026-12-05' }, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(true)
    expect(isLateInPhase({ devolucao_date: null, event_date: '2026-12-09' }, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(false)
    expect(isLateInPhase({ devolucao_date: null, event_date: '2026-12-12' }, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(false)
  })

  it('aguardando devolução com data de devolução no prazo: evento passado não decide', () => {
    const order = { devolucao_date: '2026-12-12', event_date: '2026-12-05' }
    expect(isLateInPhase(order, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(false)
  })

  it('devolução hoje ainda não está atrasada', () => {
    expect(isLateInPhase({ devolucao_date: '2026-12-10' }, 'AGUARDANDO_DEVOLUCAO', NOW)).toBe(false)
  })

  it('aba Atrasadas: a OS mostra o atraso (badge e data em vermelho)', () => {
    expect(isLateInPhase({ devolucao_date: '2026-12-01' }, 'ATRASADO', NOW)).toBe(true)
    expect(isLateInPhase({ devolucao_date: null, event_date: '2026-12-01' }, 'ATRASADO', NOW)).toBe(true)
    expect(isLateInPhase({ devolucao_date: '2026-12-01', data_devolvido: '2026-12-10' }, 'ATRASADO', NOW)).toBe(false)
  })

  it('aguardando retirada: retirada de anteontem está atrasada, a de ontem não', () => {
    expect(isLateInPhase({ retirada_date: '2026-12-08' }, 'AGUARDANDO_RETIRADA', NOW)).toBe(true)
    expect(isLateInPhase({ retirada_date: '2026-12-09' }, 'AGUARDANDO_RETIRADA', NOW)).toBe(false)
    expect(isLateInPhase({ retirada_date: '2026-12-11' }, 'AGUARDANDO_RETIRADA', NOW)).toBe(false)
  })

  it('aguardando retirada: evento que já passou também é atraso, com a mesma tolerância', () => {
    expect(isLateInPhase({ retirada_date: null, event_date: '2026-12-05' }, 'AGUARDANDO_RETIRADA', NOW)).toBe(true)
    expect(isLateInPhase({ retirada_date: null, event_date: '2026-12-09' }, 'AGUARDANDO_RETIRADA', NOW)).toBe(false)
  })

  it('aguardando retirada: já retirada não está atrasada', () => {
    const order = { retirada_date: '2026-12-01', data_retirado: '2026-12-01' }
    expect(isLateInPhase(order, 'AGUARDANDO_RETIRADA', NOW)).toBe(false)
  })

  it('nas outras fases nunca marca atraso', () => {
    const order = { retirada_date: '2026-01-01', devolucao_date: '2026-01-02', esta_atrasada: true }
    for (const tab of ['PENDENTE', 'EM_PRODUCAO', 'RECUSADA', 'FINALIZADO', 'CANCELADA']) {
      expect(isLateInPhase(order, tab, NOW)).toBe(false)
    }
  })
})

describe('actionsFor', () => {
  const order = { id: 7, remaining_payment: 100 }

  it('toda aba oferece Contrato, para qualquer usuário', () => {
    for (const tab of TABS) {
      expect(ids(actionsFor(tab.key, { isAdmin: false, order }))).toContain('contrato')
    }
  })

  it('toda aba oferece Imprimir', () => {
    for (const tab of TABS) {
      expect(ids(actionsFor(tab.key, { isAdmin: false, order }))).toContain('imprimir')
      expect(ids(actionsFor(tab.key, { isAdmin: true, order }))).toContain('imprimir')
    }
  })

  it('finalizada, cancelada e recusada sem pagamento não têm Editar nem Cancelar', () => {
    for (const phase of ['FINALIZADO', 'RECUSADA', 'CANCELADA']) {
      const actions = ids(actionsFor(phase, { isAdmin: true, order }))
      expect(actions).not.toContain('editar')
      expect(actions).not.toContain('cancelar')
    }
  })

  it('a ação principal da fase vem primeiro', () => {
    expect(actionsFor('PENDENTE', { isAdmin: false, order })[0].id).toBe('editar')
    expect(actionsFor('EM_PRODUCAO', { isAdmin: false, order })[0].id).toBe('produzida')
    expect(actionsFor('AGUARDANDO_RETIRADA', { isAdmin: false, order })[0].id).toBe('retirada')
    expect(actionsFor('AGUARDANDO_DEVOLUCAO', { isAdmin: false, order })[0].id).toBe('devolvida')
    expect(actionsFor('ATRASADO', { isAdmin: false, order })[0].id).toBe('devolvida')
    // A late return is only in Atrasadas now, so the balance is taken there.
    expect(actionsFor('ATRASADO', { isAdmin: false, order }).map((a) => a.id)).toContain('pagamento')
    expect(actionsFor('RECUSADA', { isAdmin: false, order })[0].id).toBe('reabrir')
    expect(actionsFor('FINALIZADO', { isAdmin: false, order })[0].id).toBe('imprimir')
  })

  it('ações destrutivas ficam sempre no fim', () => {
    for (const tab of TABS) {
      const actions = actionsFor(tab.key, { isAdmin: true, order })
      const firstDanger = actions.findIndex((a) => a.tone === 'danger')
      if (firstDanger === -1) continue
      expect(actions.slice(firstDanger).every((a) => a.tone === 'danger')).toBe(true)
    }
  })

  it('excluir, estorno e alterar fase só aparecem para o administrador', () => {
    for (const tab of TABS) {
      const actions = ids(actionsFor(tab.key, { isAdmin: false, order }))
      expect(actions).not.toContain('excluir')
      expect(actions).not.toContain('estorno')
      expect(actions).not.toContain('fase')
    }
    expect(ids(actionsFor('FINALIZADO', { isAdmin: true, order }))).toEqual(
      expect.arrayContaining(['estorno', 'fase', 'excluir'])
    )
  })

  it('pagamento some quando não há nada a receber', () => {
    expect(ids(actionsFor('AGUARDANDO_RETIRADA', { isAdmin: false, order }))).toContain('pagamento')
    const paid = { id: 8, remaining_payment: '0.00' }
    expect(ids(actionsFor('AGUARDANDO_RETIRADA', { isAdmin: false, order: paid }))).not.toContain('pagamento')
  })

  it('todas as ações têm rótulo de texto', () => {
    for (const tab of TABS) {
      for (const action of actionsFor(tab.key, { isAdmin: true, order })) {
        expect(action.label).toMatch(/^[A-ZÁÉÍÓÚ]/)
      }
    }
  })

  it('cancelar diz o que acontece: sem pagamento é recusa, com pagamento é cancelamento', () => {
    const unpaid = { id: 9, advance_payment: '0.00', remaining_payment: 300 }
    const paid = { id: 10, advance_payment: '150.00', remaining_payment: 150 }
    const label = (o) => actionsFor('PENDENTE', { isAdmin: false, order: o }).find((a) => a.id === 'cancelar').label
    expect(label(unpaid)).toBe('Recusar atendimento')
    expect(label(paid)).toBe('Cancelar OS')
  })

  it('atrasada sem pagamento (parceria a R$ 0) mostra Cancelar OS: recusar não vale com a roupa na rua', () => {
    const unpaid = { id: 13, advance_payment: '0.00', remaining_payment: 0 }
    expect(actionsFor('ATRASADO', { isAdmin: true, order: unpaid }).find((a) => a.id === 'cancelar').label).toBe('Cancelar OS')
  })

  it('recusada com dinheiro pago (legado) pode virar cancelamento; sem pagamento, não', () => {
    const paid = { id: 11, advance_payment: '80.00', remaining_payment: 0 }
    const cancel = actionsFor('RECUSADA', { isAdmin: false, order: paid }).find((a) => a.id === 'cancelar')
    expect(cancel.label).toBe('Cancelar OS')
    expect(ids(actionsFor('RECUSADA', { isAdmin: false, order: { id: 12, advance_payment: 0 } }))).not.toContain('cancelar')
  })

  it('cancelada: imprimir e contrato para todos; desfazer o cancelamento e excluir só para o administrador', () => {
    expect(ids(actionsFor('CANCELADA', { isAdmin: false, order }))).toEqual(['imprimir', 'contrato'])
    // "Alterar fase" abria uma lista vazia; sair de CANCELADA é desfazer o cancelamento.
    expect(ids(actionsFor('CANCELADA', { isAdmin: true, order }))).toEqual(['imprimir', 'contrato', 'desfazer', 'atendente', 'excluir'])
    const undo = actionsFor('CANCELADA', { isAdmin: true, order }).find((a) => a.id === 'desfazer')
    expect(undo).toMatchObject({ label: 'Desfazer cancelamento', menu: true })
  })

  it('fase desconhecida não oferece nada além de imprimir e contrato', () => {
    expect(ids(actionsFor('XPTO', { isAdmin: true, order }))).toEqual(['imprimir', 'contrato'])
  })
})

describe('trocar o atendente', () => {
  const order = { id: 7, remaining_payment: 100 }

  it('em Pendentes qualquer um troca, como antes', () => {
    expect(ids(actionsFor('PENDENTE', { isAdmin: false, order }))).toContain('atendente')
    expect(ids(actionsFor('PENDENTE', { isAdmin: true, order }))).toContain('atendente')
  })

  it('depois da locação só o administrador troca, em qualquer fase', () => {
    for (const tab of TABS.filter((t) => t.key !== 'PENDENTE')) {
      expect(ids(actionsFor(tab.key, { isAdmin: false, order }))).not.toContain('atendente')
      const admin = actionsFor(tab.key, { isAdmin: true, order }).find((a) => a.id === 'atendente')
      expect(admin).toMatchObject({ label: 'Atendente', adminOnly: true, menu: true })
    }
  })
})

describe('bulkActionsFor', () => {
  it('cada fase tem a sua transição em lote e todas imprimem', () => {
    expect(ids(bulkActionsFor('EM_PRODUCAO'))).toEqual(['produzidas', 'imprimir'])
    expect(ids(bulkActionsFor('AGUARDANDO_RETIRADA'))).toEqual(['retiradas', 'imprimir'])
    expect(ids(bulkActionsFor('AGUARDANDO_DEVOLUCAO'))).toEqual(['devolvidas', 'imprimir'])
    expect(ids(bulkActionsFor('ATRASADO'))).toEqual(['devolvidas', 'imprimir'])
    expect(ids(bulkActionsFor('PENDENTE'))).toEqual(['imprimir'])
    expect(ids(bulkActionsFor('FINALIZADO'))).toEqual(['imprimir'])
  })

  it('rótulos dizem o resultado', () => {
    const labels = bulkActionsFor('AGUARDANDO_RETIRADA').map((a) => a.label)
    expect(labels).toEqual(['Marcar como retiradas', 'Imprimir selecionadas'])
  })
})

describe('phaseLabel / phaseClassName', () => {
  it('labels every phase in shop vocabulary, CANCELADA and EM_PRODUCAO included', () => {
    expect(phaseLabel('EM_PRODUCAO')).toBe('Em produção')
    expect(phaseLabel('CANCELADA')).toBe('Cancelada')
    expect(phaseLabel('AGUARDANDO_DEVOLUCAO')).toBe('Aguardando devolução')
    expect(phaseLabel('aguardando retirada')).toBe('Aguardando retirada')
    expect(phaseLabel('FINALIZADO')).toBe('Finalizada')
  })

  it('returns a neutral fallback instead of the raw enum when unknown or empty', () => {
    expect(phaseLabel(null)).toBe('Sem fase')
    expect(phaseLabel('NOVA_FASE')).toBe('Nova fase')
  })

  it('gives a stable CSS class per phase', () => {
    expect(phaseClassName('CANCELADA')).toBe('phase-chip phase-cancelada')
    expect(phaseClassName(undefined)).toBe('phase-chip phase-desconhecida')
  })
})

describe('canLinkEvent', () => {
  it('OS em andamento pode trocar ou vincular evento; fechada não', () => {
    for (const phase of ['PENDENTE', 'EM_PRODUCAO', 'AGUARDANDO_RETIRADA', 'AGUARDANDO_DEVOLUCAO', 'ATRASADO']) {
      expect(canLinkEvent(phase)).toBe(true)
    }
    for (const phase of ['FINALIZADO', 'RECUSADA', 'CANCELADA', undefined]) {
      expect(canLinkEvent(phase)).toBe(false)
    }
  })
})

// Round 2 (H "Atrasadas lets an atendente cancel a rental the client already took"):
// the clothes already left the store, so a clause-3 credit is not the attendant's
// call. Only the admin sees Cancelar there; Aguardando devolução had none already.
describe('cancelar depois da retirada', () => {
  const paid = { id: 30, advance_payment: 200, total_value: 400 }
  it('atendente não vê Cancelar em Atrasadas nem em Aguardando devolução', () => {
    for (const phase of ['ATRASADO', 'AGUARDANDO_DEVOLUCAO']) {
      expect(actionsFor(phase, { isAdmin: false, order: paid }).map((a) => a.id)).not.toContain('cancelar')
    }
  })
  it('administrador pode cancelar nas duas abas (uma regra só)', () => {
    expect(actionsFor('ATRASADO', { isAdmin: true, order: paid }).map((a) => a.id)).toContain('cancelar')
    expect(actionsFor('AGUARDANDO_DEVOLUCAO', { isAdmin: true, order: paid }).map((a) => a.id)).toContain('cancelar')
  })
  it('data de retirada gravada também conta como retirada, em qualquer aba', () => {
    const levou = { ...paid, data_retirado: '2026-11-28T10:00:00-03:00' }
    expect(actionsFor('AGUARDANDO_RETIRADA', { isAdmin: false, order: levou }).map((a) => a.id)).not.toContain('cancelar')
    expect(actionsFor('AGUARDANDO_RETIRADA', { isAdmin: true, order: levou }).map((a) => a.id)).toContain('cancelar')
  })
  it('antes da retirada o atendente continua cancelando', () => {
    for (const phase of ['PENDENTE', 'EM_PRODUCAO', 'AGUARDANDO_RETIRADA']) {
      expect(actionsFor(phase, { isAdmin: false, order: paid }).map((a) => a.id)).toContain('cancelar')
    }
  })
})

// Round 2: closed orders are read-only for non-admins in the API too; the list never
// offers Editar there, for anyone (admins correct them from the OS/contract page).
describe('OS fechada sem Editar na lista', () => {
  it.each(['FINALIZADO', 'RECUSADA', 'CANCELADA'])('%s', (phase) => {
    for (const isAdmin of [false, true]) {
      expect(actionsFor(phase, { isAdmin, order: { id: 1 } }).map((a) => a.id)).not.toContain('editar')
    }
  })
  it('desfazer cancelamento é só do administrador', () => {
    expect(actionsFor('CANCELADA', { isAdmin: false, order: { id: 1 } }).map((a) => a.id)).not.toContain('desfazer')
    expect(actionsFor('CANCELADA', { isAdmin: true, order: { id: 1 } }).map((a) => a.id)).toContain('desfazer')
  })
})
