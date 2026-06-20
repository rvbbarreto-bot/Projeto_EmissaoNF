import type { NfItem, NfStatus, TransitionAction } from './types'

export const INITIAL_NOTAS: NfItem[] = [
  {
    id: 'NF-1001',
    tenant: 'Exeq Contabilidade SP',
    tomador: 'Clinica Vida LTDA',
    documento: '12345678000199',
    servico: 'Consultoria contabil',
    codigoServico: '1.01',
    valor: 1580.9,
    competencia: '2026-04',
    municipio: '3550308',
    status: 'PENDING_CLIENT_CONFIRMATION',
    updatedAt: new Date().toISOString(),
    timeline: ['Rascunho criado', 'Validacao estrutural OK', 'Aguardando confirmacao do cliente'],
  },
  {
    id: 'NF-1002',
    tenant: 'Exeq Contabilidade SP',
    tomador: 'Moura Tech SA',
    documento: '99887766000144',
    servico: 'Licenciamento de software',
    codigoServico: '1.05',
    valor: 12200,
    competencia: '2026-04',
    municipio: '3550308',
    status: 'PENDING_FISCAL_REVIEW',
    updatedAt: new Date().toISOString(),
    timeline: ['Cliente confirmou', 'Encaminhada para revisao fiscal'],
  },
]

export function withLog(item: NfItem, status: NfStatus, event: string): NfItem {
  return {
    ...item,
    status,
    updatedAt: new Date().toISOString(),
    timeline: [event, ...item.timeline],
  }
}

export function reduceTransition(item: NfItem, action: TransitionAction): NfItem {
  if (action === 'request-client') return withLog(item, 'PENDING_CLIENT_CONFIRMATION', 'Solicitada confirmacao do cliente')
  if (action === 'confirm-client') return withLog(item, 'CLIENT_CONFIRMED', 'Cliente confirmou a emissao')
  if (action === 'submit-fiscal') return withLog(item, 'PENDING_FISCAL_REVIEW', 'Encaminhada para revisao fiscal')
  if (action === 'approve') return withLog(item, 'APPROVED_FOR_ISSUE', 'Aprovacao fiscal registrada')
  if (action === 'enqueue') return withLog(item, 'QUEUED_FOR_ISSUE', 'Nota colocada na fila de emissao')
  if (action === 'process') return withLog(item, 'ISSUED', 'Processamento concluido: nota emitida')
  return withLog(item, 'PENDING_CLIENT_CONFIRMATION', 'Campo critico alterado: confirmacao invalidada')
}
