export type NfIssueStatus =
  | "DRAFT"
  | "VALIDATION_ERROR"
  | "PENDING_CLIENT_CONFIRMATION"
  | "CLIENT_CONFIRMED"
  | "PENDING_FISCAL_REVIEW"
  | "APPROVED_FOR_ISSUE"
  | "QUEUED_FOR_ISSUE"
  | "PROCESSING"
  | "ISSUED"
  | "REJECTED"
  | "CANCEL_REQUESTED"
  | "CANCELLED"
  | "FAILED";

export type NfQueueStatus =
  | "PENDING"
  | "LOCKED"
  | "PROCESSING"
  | "DONE"
  | "FAILED"
  | "RETRY_SCHEDULED"
  | "DEAD_LETTER";

export type NfOperationType = "EMIT" | "CANCEL" | "STATUS_SYNC" | "XML_DOWNLOAD" | "PDF_DOWNLOAD";

export type NfPayloadV1 = {
  cnpj_prestador: string;
  razao_social_prestador: string;
  municipio_prestador_ibge: string;
  documento_tomador: string;
  nome_tomador: string;
  municipio_tomador_ibge: string;
  descricao_servico: string;
  codigo_servico: string;
  valor_servico: number;
  competencia: string;
  natureza_operacao: string;
  regime_tributario: string;
  email_envio: string;
};

export type NfIssueRow = {
  id: string;
  tenant_id: string;
  cnpj_emitente: string;
  operation_type: NfOperationType;
  idempotency_key: string;
  status: NfIssueStatus;
  payload: NfPayloadV1;
  content_version: number;
  last_confirmed_hash: string | null;
  last_confirmed_at: string | null;
  created_at: string;
  updated_at: string;
};
