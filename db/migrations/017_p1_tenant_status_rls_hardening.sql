-- P1.1 + P1.2: endurece isolamento multi-tenant e padroniza status de tenant.
-- Idempotente.

ALTER TABLE tenants
  DROP CONSTRAINT IF EXISTS tenants_status_check;

ALTER TABLE tenants
  ADD CONSTRAINT tenants_status_check
  CHECK (status IN ('active', 'suspended', 'inactive', 'blocked', 'pending_setup', 'trial'));

-- Tabelas críticas de ciclo fiscal por tenant.
ALTER TABLE automacao.fiscal_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.municipal_tax_rule ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.fiscal_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.nf_issue ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.nf_issue_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.nf_client_confirmation ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.nf_fiscal_approval ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.nf_payload_snapshot ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.nf_provider_response ENABLE ROW LEVEL SECURITY;
ALTER TABLE automacao.nf_lifecycle_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fiscal_profile_tenant_isolation ON automacao.fiscal_profile;
CREATE POLICY fiscal_profile_tenant_isolation ON automacao.fiscal_profile
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS municipal_tax_rule_tenant_isolation ON automacao.municipal_tax_rule;
CREATE POLICY municipal_tax_rule_tenant_isolation ON automacao.municipal_tax_rule
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS fiscal_event_tenant_isolation ON automacao.fiscal_event;
CREATE POLICY fiscal_event_tenant_isolation ON automacao.fiscal_event
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS nf_issue_tenant_isolation ON automacao.nf_issue;
CREATE POLICY nf_issue_tenant_isolation ON automacao.nf_issue
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS nf_issue_queue_tenant_isolation ON automacao.nf_issue_queue;
CREATE POLICY nf_issue_queue_tenant_isolation ON automacao.nf_issue_queue
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS nf_client_confirmation_tenant_isolation ON automacao.nf_client_confirmation;
CREATE POLICY nf_client_confirmation_tenant_isolation ON automacao.nf_client_confirmation
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS nf_fiscal_approval_tenant_isolation ON automacao.nf_fiscal_approval;
CREATE POLICY nf_fiscal_approval_tenant_isolation ON automacao.nf_fiscal_approval
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS nf_payload_snapshot_tenant_isolation ON automacao.nf_payload_snapshot;
CREATE POLICY nf_payload_snapshot_tenant_isolation ON automacao.nf_payload_snapshot
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS nf_provider_response_tenant_isolation ON automacao.nf_provider_response;
CREATE POLICY nf_provider_response_tenant_isolation ON automacao.nf_provider_response
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

DROP POLICY IF EXISTS nf_lifecycle_audit_tenant_isolation ON automacao.nf_lifecycle_audit;
CREATE POLICY nf_lifecycle_audit_tenant_isolation ON automacao.nf_lifecycle_audit
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

