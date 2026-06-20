-- V2 — Migração 002: domínio CRM + agenda (agnóstico de ramo)

BEGIN;

CREATE TYPE funnel_status AS ENUM (
  'novo_contato',
  'conversando',
  'consulta_agendada',
  'compareceu',
  'follow_up',
  'fechado',
  'perdido'
);

CREATE TYPE appointment_status AS ENUM (
  'agendado',
  'confirmado',
  'compareceu',
  'faltou',
  'cancelado'
);

CREATE TYPE dia_semana AS ENUM (
  'domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'
);

-- Branding por tenant (substitui office_config mono-linha)
CREATE TABLE tenant_branding (
  tenant_id     UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  display_name  TEXT NOT NULL,
  logo_url      TEXT,
  favicon_url   TEXT,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tenant_business_hours (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  dia         dia_semana NOT NULL,
  aberto      BOOLEAN NOT NULL DEFAULT false,
  hora_inicio TIME,
  hora_fim    TIME,
  UNIQUE (tenant_id, dia),
  CONSTRAINT chk_bh_hours CHECK (
    (aberto = false) OR (hora_inicio IS NOT NULL AND hora_fim IS NOT NULL)
  )
);

-- Profissional/agenda: nome neutro (advogado, médico, consultor)
CREATE TABLE tenant_staff (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  nome        TEXT NOT NULL,
  cor         TEXT NOT NULL DEFAULT '#1B3A5C',
  ativo       BOOLEAN NOT NULL DEFAULT true,
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_staff_tenant ON tenant_staff(tenant_id);

CREATE TABLE tenant_staff_hours (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id    UUID NOT NULL REFERENCES tenant_staff(id) ON DELETE CASCADE,
  dia         dia_semana NOT NULL,
  aberto      BOOLEAN NOT NULL DEFAULT false,
  hora_inicio TIME,
  hora_fim    TIME,
  UNIQUE (staff_id, dia),
  CONSTRAINT chk_sh_hours CHECK (
    (aberto = false) OR (hora_inicio IS NOT NULL AND hora_fim IS NOT NULL)
  )
);

CREATE INDEX idx_staff_hours_staff ON tenant_staff_hours(staff_id);

-- Contato / lead (núcleo CRM)
CREATE TABLE contacts (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  nome                    TEXT,
  channel_phone           TEXT NOT NULL,
  motivo_contato          TEXT,
  resumo_conversa         TEXT,
  status                  funnel_status NOT NULL DEFAULT 'novo_contato',
  inicio_atendimento      TIMESTAMPTZ,
  ultima_mensagem         TIMESTAMPTZ,
  external_account_id     TEXT,
  external_conversation_id TEXT,
  external_contact_id     TEXT,
  external_inbox_id       TEXT,
  follow_up_1             TIMESTAMPTZ,
  follow_up_2             TIMESTAMPTZ,
  follow_up_3             TIMESTAMPTZ,
  data_agendamento        TIMESTAMPTZ,
  external_appointment_id TEXT,
  anotacoes               TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contacts_tenant_status ON contacts(tenant_id, status);
CREATE INDEX idx_contacts_tenant_phone ON contacts(tenant_id, channel_phone);
CREATE INDEX idx_contacts_tenant_inicio ON contacts(tenant_id, inicio_atendimento);
CREATE INDEX idx_contacts_tenant_ultima ON contacts(tenant_id, ultima_mensagem);

COMMENT ON COLUMN contacts.external_account_id IS 'Ex.: Chatwoot account id — não exibir em UI pública.';
COMMENT ON COLUMN contacts.channel_phone IS 'Identificador canônico do contato no canal (ex. WhatsApp E.164).';

-- Promoção lead → cliente (pós comparecimento)
CREATE TABLE converted_clients (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  contact_id           UUID NOT NULL UNIQUE REFERENCES contacts(id) ON DELETE CASCADE,
  data_primeira_visita DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, contact_id)
);

CREATE INDEX idx_converted_tenant ON converted_clients(tenant_id);

CREATE TABLE appointments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  staff_id         UUID NOT NULL REFERENCES tenant_staff(id) ON DELETE RESTRICT,
  contact_id       UUID REFERENCES contacts(id) ON DELETE SET NULL,
  converted_id    UUID REFERENCES converted_clients(id) ON DELETE SET NULL,
  data_hora_inicio TIMESTAMPTZ NOT NULL,
  data_hora_fim    TIMESTAMPTZ NOT NULL,
  status           appointment_status NOT NULL DEFAULT 'agendado',
  observacoes      TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_appt_party CHECK (
    contact_id IS NOT NULL OR converted_id IS NOT NULL
  )
);

CREATE INDEX idx_appt_tenant_start ON appointments(tenant_id, data_hora_inicio);
CREATE INDEX idx_appt_tenant_staff ON appointments(tenant_id, staff_id);
CREATE INDEX idx_appt_tenant_status ON appointments(tenant_id, status);

-- View para automações: minutos desde última mensagem (evita GENERATED com NOW() — imutabilidade PG)
CREATE OR REPLACE VIEW v_contact_automation_metrics AS
SELECT
  c.*,
  CASE
    WHEN c.ultima_mensagem IS NULL THEN NULL
    ELSE EXTRACT(EPOCH FROM (NOW() - c.ultima_mensagem)) / 60.0
  END AS minutos_ultima_mensagem
FROM contacts c;

COMMENT ON VIEW v_contact_automation_metrics IS 'Métricas voláteis para n8n/cron; não materializar com NOW() em coluna gerada.';

COMMIT;
