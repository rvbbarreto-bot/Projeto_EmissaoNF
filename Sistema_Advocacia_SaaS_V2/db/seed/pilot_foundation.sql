-- Seed opcional — STAGING / Foundation (sem membership — ver pilot_membership.sql)
-- Executar no SQL Editor com privilégios que ignorem RLS (ex.: service role) ou como postgres.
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
