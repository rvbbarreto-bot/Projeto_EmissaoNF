-- V2 — Migração 001: núcleo multi-tenant + vertical
-- Destino: PostgreSQL 15+ (Supabase)
-- Executar em ordem numérica.

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Vertical de negócio (catálogo estável; expandir via migration)
CREATE TYPE vertical_key AS ENUM ('legal', 'health', 'generic');

CREATE TYPE tenant_status AS ENUM ('trial', 'active', 'suspended', 'churned');

CREATE TABLE tenants (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT NOT NULL UNIQUE,
  legal_name      TEXT NOT NULL,
  vertical        vertical_key NOT NULL DEFAULT 'generic',
  status          tenant_status NOT NULL DEFAULT 'trial',
  settings        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tenants_vertical ON tenants(vertical);
CREATE INDEX idx_tenants_status ON tenants(status);

COMMENT ON TABLE tenants IS 'Cliente contratante do SaaS (inquilino). Todo dado operacional referencia tenant_id.';
COMMENT ON COLUMN tenants.settings IS 'Merge com config/verticals/*.yaml em runtime; chaves de feature flag e copy.';

COMMIT;
