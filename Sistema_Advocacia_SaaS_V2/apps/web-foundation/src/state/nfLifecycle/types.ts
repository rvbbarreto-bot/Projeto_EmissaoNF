export type NfStatus =
  | 'DRAFT'
  | 'VALIDATION_ERROR'
  | 'PENDING_CLIENT_CONFIRMATION'
  | 'CLIENT_CONFIRMED'
  | 'PENDING_FISCAL_REVIEW'
  | 'APPROVED_FOR_ISSUE'
  | 'QUEUED_FOR_ISSUE'
  | 'PROCESSING'
  | 'ISSUED'
  | 'REJECTED'
  | 'CANCEL_REQUESTED'
  | 'CANCELLED'
  | 'FAILED'

export type NfItem = {
  id: string
  tenant: string
  tomador: string
  documento: string
  servico: string
  codigoServico: string
  valor: number
  competencia: string
  municipio: string
  status: NfStatus
  updatedAt: string
  timeline: string[]
}

export type CreateNfInput = Omit<NfItem, 'updatedAt' | 'timeline' | 'status'>

export type TransitionAction =
  | 'request-client'
  | 'confirm-client'
  | 'submit-fiscal'
  | 'approve'
  | 'enqueue'
  | 'process'
  | 'invalidate'

export const STATUS_LABEL: Record<NfStatus, string> = {
  DRAFT: 'Rascunho',
  VALIDATION_ERROR: 'Erro de validacao',
  PENDING_CLIENT_CONFIRMATION: 'Aguardando cliente',
  CLIENT_CONFIRMED: 'Cliente confirmou',
  PENDING_FISCAL_REVIEW: 'Revisao fiscal',
  APPROVED_FOR_ISSUE: 'Aprovada p/ emissao',
  QUEUED_FOR_ISSUE: 'Na fila',
  PROCESSING: 'Processando',
  ISSUED: 'Emitida',
  REJECTED: 'Rejeitada',
  CANCEL_REQUESTED: 'Cancelamento solicitado',
  CANCELLED: 'Cancelada',
  FAILED: 'Falha tecnica',
}
