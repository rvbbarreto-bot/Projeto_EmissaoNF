-- V2 — Migração 003: membership + RLS (Supabase Auth)
-- Pré-requiso: JWT custom claim `tenant_id` (uuid) e opcionalmente `tenant_role` (text).
-- Alternativa documentada em docs/02: BFF com service_role (não expor no browser).

BEGIN;

-- Perfis alinhados a auth.users (1 usuário pode pertencer a N tenants)
CREATE TABLE tenant_memberships (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role        TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'readonly')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, user_id)
);

CREATE INDEX idx_membership_user ON tenant_memberships(user_id);
CREATE INDEX idx_membership_tenant ON tenant_memberships(tenant_id);

-- Função: tenants que o usuário atual pode acessar
CREATE OR REPLACE FUNCTION public.user_tenant_ids()
RETURNS SETOF UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM tenant_memberships WHERE user_id = auth.uid();
$$;

-- Opcional: claim direto no JWT (menos joins; exige pipeline de emissão de token)
CREATE OR REPLACE FUNCTION public.jwt_tenant_id()
RETURNS UUID
LANGUAGE SQL
STABLE
AS $$
  NULLIF((current_setting('request.jwt.claims', true)::json->>'tenant_id'), '')::uuid;
$$;

COMMENT ON FUNCTION public.jwt_tenant_id IS 'Se usar claim tenant_id no JWT; senão usar apenas user_tenant_ids().';

-- RLS
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_branding ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_staff_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE converted_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_memberships ENABLE ROW LEVEL SECURITY;

-- tenants: usuário vê apenas tenants onde tem membership
CREATE POLICY tenants_select ON tenants FOR SELECT
  USING (id IN (SELECT public.user_tenant_ids()));

CREATE POLICY tenants_update_owner ON tenants FOR UPDATE
  USING (
    id IN (
      SELECT tenant_id FROM tenant_memberships
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Demais tabelas: isolamento por tenant_id ∈ memberships
CREATE POLICY tenant_branding_all ON tenant_branding FOR ALL
  USING (tenant_id IN (SELECT public.user_tenant_ids()))
  WITH CHECK (tenant_id IN (SELECT public.user_tenant_ids()));

CREATE POLICY tenant_business_hours_all ON tenant_business_hours FOR ALL
  USING (tenant_id IN (SELECT public.user_tenant_ids()))
  WITH CHECK (tenant_id IN (SELECT public.user_tenant_ids()));

CREATE POLICY tenant_staff_all ON tenant_staff FOR ALL
  USING (tenant_id IN (SELECT public.user_tenant_ids()))
  WITH CHECK (tenant_id IN (SELECT public.user_tenant_ids()));

CREATE POLICY tenant_staff_hours_all ON tenant_staff_hours FOR ALL
  USING (
    staff_id IN (
      SELECT ts.id FROM tenant_staff ts
      WHERE ts.tenant_id IN (SELECT public.user_tenant_ids())
    )
  )
  WITH CHECK (
    staff_id IN (
      SELECT ts.id FROM tenant_staff ts
      WHERE ts.tenant_id IN (SELECT public.user_tenant_ids())
    )
  );

CREATE POLICY contacts_all ON contacts FOR ALL
  USING (tenant_id IN (SELECT public.user_tenant_ids()))
  WITH CHECK (tenant_id IN (SELECT public.user_tenant_ids()));

CREATE POLICY converted_all ON converted_clients FOR ALL
  USING (tenant_id IN (SELECT public.user_tenant_ids()))
  WITH CHECK (tenant_id IN (SELECT public.user_tenant_ids()));

CREATE POLICY appointments_all ON appointments FOR ALL
  USING (tenant_id IN (SELECT public.user_tenant_ids()))
  WITH CHECK (tenant_id IN (SELECT public.user_tenant_ids()));

CREATE POLICY membership_select ON tenant_memberships FOR SELECT
  USING (tenant_id IN (SELECT public.user_tenant_ids()) OR user_id = auth.uid());

-- Service role bypassa RLS automaticamente no Supabase

COMMIT;
