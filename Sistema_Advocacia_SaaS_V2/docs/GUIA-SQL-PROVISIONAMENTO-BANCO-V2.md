# Guia SQL — provisionamento completo do banco (SaaS V2)

**Versão do schema:** V2 (multi-tenant + RLS)  
**Destino:** PostgreSQL 15+ / **Supabase** (recomendado para Auth + PostgREST)  
**Documento conjunto:** DBA · DevOps · Engenharia de sistemas · Backend

Este arquivo concentra **todas as queries** necessárias para **criar** o modelo de dados, **políticas RLS**, **funções/triggers**, **seed de staging** e **queries de verificação**.  
As mesmas queries existem fatiadas em `../db/migrations/` e `../db/seed/` — **fonte da verdade para CI** são os arquivos separados; **este guia** serve para auditoria, comitê e execução manual no SQL Editor.

---

## 1. Papéis e responsabilidades (quem faz o quê)

| Perfil | Responsabilidade neste provisionamento |
|--------|----------------------------------------|
| **DevOps / Plataforma** | Criar projeto Supabase (staging/prod), variáveis de ambiente, backup/restore, **não** expor `service_role` no browser. |
| **DBA / Backend sênior** | Executar migrações na ordem, revisar erros, validar RLS, índices e `EXPLAIN` nas consultas críticas. |
| **Eng. de sistemas** | Garantir coerência com arquitetura (multi-tenant, Auth, integração n8n), aprovar desvios documentados. |
| **Segurança / DPO (consulta)** | Validar tratamento de dados sensíveis em seeds de **produção** (não use telefone real em PR público). |

---

## 2. Pré-condições (antes de qualquer `CREATE`)

1. **Projeto vazio ou decisão explícita de reciclar** — os scripts usam `CREATE TYPE` / `CREATE TABLE`; **reexecução** em banco já provisionado falhará (tipos/tabelas existentes). Para iterar: usar migrações incrementais novas (`005_...sql`), não reaplicar o bloco inteiro.  
2. **Supabase:** Auth habilitado — a migração **003** referencia `auth.users`.  
3. **Papel de execução:** use **SQL Editor** com usuário que possa criar objetos em `public` (no Supabase, painel já usa papel adequado). **Seeds** e **membership** podem exigir **service role** se RLS bloquear inserções via PostgREST.  
4. **Fuso horário (opcional):** no Supabase, timezone de sessão costuma ser configurado no projeto; não é obrigatório para este schema.

---

## 3. Passo a passo (ordem obrigatória)

| Passo | Conteúdo | Critério de “ok” |
|-------|-----------|-------------------|
| **P1** | Bloco SQL **001** (tipos + `tenants`) | `SELECT COUNT(*) FROM tenants` não falha (pode ser 0). |
| **P2** | Bloco SQL **002** (CRM + agenda + view) | Tabelas `contacts`, `appointments` existem; `SELECT * FROM v_contact_automation_metrics LIMIT 1` executa. |
| **P3** | Bloco SQL **003** (membership + RLS) | `tenant_memberships` existe; políticas listáveis em *Authentication → Policies* ou `pg_policies`. |
| **P4** | Bloco SQL **004** (triggers) | Triggers `tr_staff_seed_hours` e `tr_appt_compareceu` existem. |
| **P5** | Seed **`pilot_foundation.sql`** | Existe tenant `slug = 'escritorio-piloto'` e ≥1 linha em `contacts` para esse tenant. |
| **P6** | Criar usuário em **Auth** (Dashboard ou signup app). | `auth.users` contém o e-mail de teste. |
| **P7** | **`pilot_membership.sql`** com UUID real | Usuário de teste vê `contacts` no app com **anon key + JWT**. |
| **P8** | Queries de **verificação** (seção 5) | Isolamento e contagens coerentes. |

---

## 4. SQL completo — Migração 001 (núcleo tenant + vertical)

```sql
-- V2 — Migração 001: núcleo multi-tenant + vertical
-- Destino: PostgreSQL 15+ (Supabase)
-- Executar em ordem numérica.

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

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
```

---

## 5. SQL completo — Migração 002 (domínio CRM + agenda + view)

```sql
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
```

---

## 6. SQL completo — Migração 003 (membership + RLS)

> **Atenção DBA:** exige `auth.users` (Supabase Auth). Em Postgres “puro”, adapte FK e políticas.

```sql
-- V2 — Migração 003: membership + RLS (Supabase Auth)

BEGIN;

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

CREATE OR REPLACE FUNCTION public.user_tenant_ids()
RETURNS SETOF UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM tenant_memberships WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.jwt_tenant_id()
RETURNS UUID
LANGUAGE SQL
STABLE
AS $$
  NULLIF((current_setting('request.jwt.claims', true)::json->>'tenant_id'), '')::uuid;
$$;

COMMENT ON FUNCTION public.jwt_tenant_id IS 'Se usar claim tenant_id no JWT; senão usar apenas user_tenant_ids().';

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_branding ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_staff_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE converted_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_memberships ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenants_select ON tenants FOR SELECT
  USING (id IN (SELECT public.user_tenant_ids()));

CREATE POLICY tenants_update_owner ON tenants FOR UPDATE
  USING (
    id IN (
      SELECT tenant_id FROM tenant_memberships
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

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

COMMIT;
```

**Nota Eng. de sistemas / Backend:** não há política `INSERT` em `tenants` para `authenticated` — criação de novo tenant costuma ser **Edge Function / BFF** com **service role** ou operação manual no painel.

---

## 7. SQL completo — Migração 004 (triggers)

> Se `EXECUTE PROCEDURE` falhar na sua versão, trocar por `EXECUTE FUNCTION` (PostgreSQL recente).

```sql
-- V2 — Migração 004: triggers

BEGIN;

CREATE OR REPLACE FUNCTION public.fn_seed_staff_hours()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO tenant_staff_hours (staff_id, dia) VALUES
    (NEW.id, 'domingo'), (NEW.id, 'segunda'), (NEW.id, 'terca'),
    (NEW.id, 'quarta'), (NEW.id, 'quinta'), (NEW.id, 'sexta'), (NEW.id, 'sabado');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS tr_staff_seed_hours ON tenant_staff;
CREATE TRIGGER tr_staff_seed_hours
  AFTER INSERT ON tenant_staff
  FOR EACH ROW EXECUTE PROCEDURE public.fn_seed_staff_hours();

CREATE OR REPLACE FUNCTION public.fn_appointment_on_compareceu()
RETURNS TRIGGER AS $$
DECLARE
  cid UUID;
BEGIN
  cid := COALESCE(NEW.contact_id, (
    SELECT cc.contact_id FROM converted_clients cc
    WHERE cc.id = NEW.converted_id AND cc.tenant_id = NEW.tenant_id
    LIMIT 1
  ));

  IF NEW.status = 'compareceu' AND cid IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO converted_clients (tenant_id, contact_id, data_primeira_visita)
    VALUES (NEW.tenant_id, cid, CURRENT_DATE)
    ON CONFLICT (contact_id) DO NOTHING;

    UPDATE contacts
    SET status = 'compareceu'
    WHERE id = cid AND tenant_id = NEW.tenant_id;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'compareceu' AND NEW.status <> 'compareceu' THEN
    cid := COALESCE(NEW.contact_id, OLD.contact_id);
    IF cid IS NOT NULL THEN
      DELETE FROM converted_clients
      WHERE contact_id = cid AND tenant_id = NEW.tenant_id;

      UPDATE contacts
      SET status = 'consulta_agendada'
      WHERE id = cid AND tenant_id = NEW.tenant_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS tr_appt_compareceu ON appointments;
CREATE TRIGGER tr_appt_compareceu
  AFTER INSERT OR UPDATE OF status, contact_id, converted_id ON appointments
  FOR EACH ROW EXECUTE PROCEDURE public.fn_appointment_on_compareceu();

COMMIT;
```

---

## 8. SQL — Seed piloto (staging)

```sql
-- Seed opcional — STAGING / Foundation
-- Pré-requisito: migrações 001–004 aplicadas.

BEGIN;

INSERT INTO tenants (slug, legal_name, vertical, status, settings)
VALUES (
  'escritorio-piloto',
  'Escritório Piloto (Staging)',
  'legal',
  'active',
  '{"source":"pilot_foundation_seed"}'::jsonb
)
ON CONFLICT (slug) DO UPDATE
SET legal_name = EXCLUDED.legal_name,
    updated_at = NOW();

INSERT INTO tenant_branding (tenant_id, display_name)
SELECT t.id, 'Escritório Piloto'
FROM tenants t WHERE t.slug = 'escritorio-piloto'
ON CONFLICT (tenant_id) DO UPDATE
SET display_name = EXCLUDED.display_name, updated_at = NOW();

INSERT INTO tenant_business_hours (tenant_id, dia, aberto, hora_inicio, hora_fim)
SELECT t.id, d.dia,
  CASE WHEN d.dia IN ('sabado', 'domingo') THEN false ELSE true END,
  CASE WHEN d.dia IN ('sabado', 'domingo') THEN NULL ELSE TIME '09:00' END,
  CASE WHEN d.dia IN ('sabado', 'domingo') THEN NULL ELSE TIME '18:00' END
FROM tenants t
CROSS JOIN (VALUES
  ('domingo'::dia_semana), ('segunda'), ('terca'), ('quarta'), ('quinta'), ('sexta'), ('sabado')
) AS d(dia)
WHERE t.slug = 'escritorio-piloto'
ON CONFLICT (tenant_id, dia) DO UPDATE SET
  aberto = EXCLUDED.aberto,
  hora_inicio = EXCLUDED.hora_inicio,
  hora_fim = EXCLUDED.hora_fim;

INSERT INTO tenant_staff (tenant_id, nome, cor, metadata)
SELECT t.id, 'Profissional Piloto', '#1B3A5C', '{}'::jsonb
FROM tenants t
WHERE t.slug = 'escritorio-piloto'
  AND NOT EXISTS (
    SELECT 1 FROM tenant_staff s WHERE s.tenant_id = t.id AND s.nome = 'Profissional Piloto'
  );

INSERT INTO contacts (tenant_id, nome, channel_phone, motivo_contato, status, inicio_atendimento)
SELECT t.id, 'Lead Teste', '+5511999990001', 'Demonstração Foundation', 'novo_contato', NOW()
FROM tenants t
WHERE t.slug = 'escritorio-piloto'
  AND NOT EXISTS (
    SELECT 1 FROM contacts c
    WHERE c.tenant_id = t.id AND c.channel_phone = '+5511999990001'
  );

COMMIT;
```

---

## 9. SQL — Membership (obrigatório para o app ver dados)

Substituir `ONLY_AUTH_USER_UUID` pelo UUID de `auth.users` do usuário de teste.

```sql
INSERT INTO tenant_memberships (tenant_id, user_id, role)
SELECT t.id, 'ONLY_AUTH_USER_UUID'::uuid, 'owner'
FROM tenants t
WHERE t.slug = 'escritorio-piloto'
ON CONFLICT (tenant_id, user_id) DO UPDATE SET role = EXCLUDED.role;
```

---

## 10. Queries de verificação (DBA / QA)

```sql
-- Objetos criados
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'tenants', 'tenant_branding', 'tenant_business_hours', 'tenant_staff',
    'tenant_staff_hours', 'contacts', 'converted_clients', 'appointments',
    'tenant_memberships'
  )
ORDER BY table_name;

-- RLS ativo
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('tenants', 'contacts', 'tenant_memberships');

-- Tenant piloto + contagem de contacts
SELECT t.slug, COUNT(c.id) AS contacts
FROM tenants t
LEFT JOIN contacts c ON c.tenant_id = t.id
WHERE t.slug = 'escritorio-piloto'
GROUP BY t.slug;

-- Membership do piloto
SELECT tm.*, u.email
FROM tenant_memberships tm
JOIN auth.users u ON u.id = tm.user_id
JOIN tenants t ON t.id = tm.tenant_id
WHERE t.slug = 'escritorio-piloto';

-- View de automação (deve retornar linhas se houver contacts)
SELECT id, channel_phone, minutos_ultima_mensagem
FROM v_contact_automation_metrics
LIMIT 5;
```

**Isolamento (com dois tenants — após seed manual do segundo):** seguir `../db/qa/rls_smoke_test.md`.

---

## 11. O que ainda falta (depende de vocês / ambiente)

| Item | Dono típico | Motivo |
|------|-------------|--------|
| **Projeto Supabase** (ou Postgres com Auth equivalente) | DevOps | Sem cloud/projeto não há onde rodar SQL. |
| **Decisão fresh vs migração** em banco legado | DBA + Eng. sistemas | `CREATE TYPE` não é idempotente sem `IF NOT EXISTS` (não usado aqui de propósito). |
| **Usuário Auth + UUID** para `pilot_membership.sql` | Backend / operação | RLS só libera dados com membership válido. |
| **Grants** em ambientes customizados | DBA | Supabase padrão costuma conceder a `authenticated`; projetos self-hosted podem precisar `GRANT`. |
| **Política de INSERT** em `tenant_memberships` para self-service | Backend | Hoje membership é operação privilegiada; convites podem exigir `005` futura. |
| **ETL V1 → V2** | DBA + Backend | Dados reais do mono-escritório → multi-tenant. |
| **Teste automatizado RLS** em CI | QA + Eng | Garantir regressão a cada PR. |
| **Timezone / locale** de exibição | Produto + Front | Banco armazena `timestamptz`; UI formata pt-BR. |

---

## 12. Referência rápida de arquivos no repositório

| Ordem | Arquivo |
|------|---------|
| 001 | `../db/migrations/001_core_tenant_and_vertical.sql` |
| 002 | `../db/migrations/002_domain_crm_scheduling.sql` |
| 003 | `../db/migrations/003_membership_and_rls.sql` |
| 004 | `../db/migrations/004_triggers_promotion.sql` |
| Seed | `../db/seed/pilot_foundation.sql` + `../db/seed/pilot_membership.sql` |

---

*Documento para comitê e operação. Alterações de schema devem preferir novas migrações numeradas e atualização coordenada deste guia.*
