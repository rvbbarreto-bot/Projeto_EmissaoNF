-- Refatoracao de escopo fiscal SaaS:
-- 1) Idempotencia por tenant + operacao + chave no ciclo de NF.
-- 2) Deduplicacao de webhook por hash quando external_event_id nao for fornecido.

ALTER TABLE automacao.nf_issue
  ADD COLUMN IF NOT EXISTS operation_type TEXT NOT NULL DEFAULT 'EMIT';

ALTER TABLE automacao.nf_issue
  DROP CONSTRAINT IF EXISTS nf_issue_operation_type_ck;

ALTER TABLE automacao.nf_issue
  ADD CONSTRAINT nf_issue_operation_type_ck
  CHECK (operation_type IN ('EMIT', 'CANCEL', 'STATUS_SYNC', 'XML_DOWNLOAD', 'PDF_DOWNLOAD'));

ALTER TABLE automacao.nf_issue DROP CONSTRAINT IF EXISTS uq_nf_issue_tenant_idempotency;

CREATE UNIQUE INDEX IF NOT EXISTS uq_nf_issue_tenant_operation_idempotency
  ON automacao.nf_issue (tenant_id, operation_type, idempotency_key);

ALTER TABLE automacao.nf_issue_queue
  ADD COLUMN IF NOT EXISTS operation_type TEXT NOT NULL DEFAULT 'EMIT';

ALTER TABLE automacao.nf_issue_queue
  DROP CONSTRAINT IF EXISTS nf_issue_queue_operation_type_ck;

ALTER TABLE automacao.nf_issue_queue
  ADD CONSTRAINT nf_issue_queue_operation_type_ck
  CHECK (operation_type IN ('EMIT', 'CANCEL', 'STATUS_SYNC', 'XML_DOWNLOAD', 'PDF_DOWNLOAD'));

DROP INDEX IF EXISTS automacao.uq_nf_issue_queue_idempotency;

CREATE UNIQUE INDEX IF NOT EXISTS uq_nf_issue_queue_tenant_operation_idempotency
  ON automacao.nf_issue_queue (tenant_id, operation_type, idempotency_key);

ALTER TABLE webhook_inbox
  ADD COLUMN IF NOT EXISTS payload_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS webhook_inbox_dedup_payload_hash_when_no_external_id
  ON webhook_inbox (tenant_id, source, payload_hash)
  WHERE external_event_id IS NULL AND payload_hash IS NOT NULL;
