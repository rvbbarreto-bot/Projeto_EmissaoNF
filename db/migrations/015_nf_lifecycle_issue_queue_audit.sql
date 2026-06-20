-- Ciclo de vida de NF (implantação segura — backend): estados, confirmação, fila, payload, retorno, auditoria append-only.
-- Pré-requisito: automacao.tenants, extensão pgcrypto.
-- Idempotente.

-- ---------------------------------------------------------------------------
-- 1) Nota / emissão (estado + payload + idempotência)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.nf_issue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  cnpj_emitente TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  content_version INT NOT NULL DEFAULT 1,
  last_confirmed_hash TEXT NULL,
  last_confirmed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT nf_issue_status_ck CHECK (status IN (
    'DRAFT',
    'VALIDATION_ERROR',
    'PENDING_CLIENT_CONFIRMATION',
    'CLIENT_CONFIRMED',
    'PENDING_FISCAL_REVIEW',
    'APPROVED_FOR_ISSUE',
    'QUEUED_FOR_ISSUE',
    'PROCESSING',
    'ISSUED',
    'REJECTED',
    'CANCEL_REQUESTED',
    'CANCELLED',
    'FAILED'
  )),
  CONSTRAINT nf_issue_cnpj_ck CHECK (cnpj_emitente ~ '^[0-9]{14}$'),
  CONSTRAINT uq_nf_issue_tenant_idempotency UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_nf_issue_tenant_status
  ON automacao.nf_issue (tenant_id, status, created_at DESC);

COMMENT ON TABLE automacao.nf_issue IS
  'Ciclo de emissão: estados e payload; nunca emitir fora do pipeline.';

-- ---------------------------------------------------------------------------
-- 2) Confirmação formal do cliente (imutável — INSERT apenas)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.nf_client_confirmation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nf_issue_id UUID NOT NULL REFERENCES automacao.nf_issue (id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  user_id TEXT NULL,
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_address TEXT NULL,
  user_agent TEXT NULL,
  payload_snapshot JSONB NOT NULL,
  confirmation_text TEXT NOT NULL,
  confirmation_hash TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nf_client_confirmation_nf
  ON automacao.nf_client_confirmation (nf_issue_id, confirmed_at DESC);

-- ---------------------------------------------------------------------------
-- 3) Aprovação fiscal (imutável — append)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.nf_fiscal_approval (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nf_issue_id UUID NOT NULL REFERENCES automacao.nf_issue (id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  approved_by TEXT NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approval_type TEXT NOT NULL DEFAULT 'MANUAL',
  fiscal_rule_version INT NULL,
  comments TEXT NULL,
  payload_snapshot JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nf_fiscal_approval_nf
  ON automacao.nf_fiscal_approval (nf_issue_id, approved_at DESC);

-- ---------------------------------------------------------------------------
-- 4) Fila de emissão (assíncrono, lock, retry)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.nf_issue_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nf_issue_id UUID NOT NULL REFERENCES automacao.nf_issue (id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  attempt_count INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 3,
  locked_at TIMESTAMPTZ NULL,
  locked_by TEXT NULL,
  last_error TEXT NULL,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT nf_issue_queue_status_ck CHECK (status IN (
    'PENDING', 'LOCKED', 'PROCESSING', 'DONE', 'FAILED', 'RETRY_SCHEDULED', 'DEAD_LETTER'
  ))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_nf_issue_queue_idempotency
  ON automacao.nf_issue_queue (tenant_id, idempotency_key);

CREATE INDEX IF NOT EXISTS idx_nf_issue_queue_status
  ON automacao.nf_issue_queue (tenant_id, status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 5) Snapshots e retorno de provedor
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.nf_payload_snapshot (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nf_issue_id UUID NOT NULL REFERENCES automacao.nf_issue (id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  queue_id UUID NULL REFERENCES automacao.nf_issue_queue (id) ON DELETE SET NULL,
  payload JSONB NOT NULL,
  payload_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nf_payload_snapshot_nf
  ON automacao.nf_payload_snapshot (nf_issue_id, created_at DESC);

CREATE TABLE IF NOT EXISTS automacao.nf_provider_response (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nf_issue_id UUID NOT NULL REFERENCES automacao.nf_issue (id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  queue_id UUID NULL REFERENCES automacao.nf_issue_queue (id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  status_code INT NULL,
  error_class TEXT NULL,
  response_body JSONB NULL,
  error_message TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nf_provider_response_nf
  ON automacao.nf_provider_response (nf_issue_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 6) Auditoria de ciclo de vida (append-only na aplicação)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.nf_lifecycle_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL DEFAULT 'NF_ISSUE',
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  actor_user_id TEXT NULL,
  actor_role TEXT NULL,
  ip_address TEXT NULL,
  user_agent TEXT NULL,
  before_data JSONB NULL,
  after_data JSONB NULL,
  metadata JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nf_lifecycle_audit_tenant
  ON automacao.nf_lifecycle_audit (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_nf_lifecycle_audit_entity
  ON automacao.nf_lifecycle_audit (entity_type, entity_id, created_at DESC);
