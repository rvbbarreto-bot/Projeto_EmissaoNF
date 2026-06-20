-- Bootstrap mínimo para testes de integração Wave1 (CI ou Postgres vazio).
-- Manter alinhado com db/migrations/012_wave1_governance_checklist_strict_terms.sql (governança).
-- Não substitui o baseline n8n em produção.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS automacao;

CREATE TABLE IF NOT EXISTS automacao.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true
);

ALTER TABLE automacao.tenants
  ADD COLUMN IF NOT EXISTS strict_emission_enabled BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE automacao.tenants
  ADD COLUMN IF NOT EXISTS terms_of_service_version TEXT NULL;

ALTER TABLE automacao.tenants
  ADD COLUMN IF NOT EXISTS terms_of_service_accepted_at TIMESTAMPTZ NULL;

ALTER TABLE automacao.tenants
  ADD COLUMN IF NOT EXISTS terms_of_service_accepted_by TEXT NULL;

CREATE TABLE IF NOT EXISTS automacao.fiscal_checklist_template (
  checklist_version TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  items JSONB NOT NULL,
  fiscal_validator_ref TEXT NULL,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO automacao.fiscal_checklist_template (
  checklist_version,
  title,
  items,
  fiscal_validator_ref,
  effective_from
)
VALUES (
  'v1-2026-04-23',
  'Checklist de ativação fiscal — NFS-e (piloto assistido)',
  '[
    {"id": "regime_prestador", "label_pt": "Regime tributário do CNPJ emissor (Simples Nacional, Lucro Presumido, Lucro Real, MEI, etc.) foi conferido com documentação e está coerente com o cadastro do tenant.", "required": true},
    {"id": "municipio_incidencia", "label_pt": "Município de incidência/prestação e uso de eventual fallback de município do tomador foram revisados pelo contador e estão adequados ao caso concreto (sem presunção silenciosa).", "required": true},
    {"id": "codigo_servico", "label_pt": "Código(s) de tributação (nacional e, se aplicável, municipal/LC 116) foram validados pelo contador para a natureza do serviço prestado.", "required": true},
    {"id": "aliquota_iss", "label_pt": "Alíquota e base de cálculo do ISS utilizadas na emissão foram conferidas com fonte acordada (tabela municipal, orientação escrita do fisco ou decisão explícita do contador — não inferência automática plena do sistema).", "required": true},
    {"id": "retencao_iss", "label_pt": "Tributação/ retenção do ISS (incluindo tipo de retenção quando houver) está alinhada à orientação contábil registrada para o tomador e ao município.", "required": true},
    {"id": "tomador", "label_pt": "Dados do tomador (CNPJ/CPF, razão social, endereço, município IBGE) foram validados para a operação.", "required": true},
    {"id": "credenciais_focus", "label_pt": "Credenciais/certificado digital e vínculo Focus NFe estão válidos e associados ao CNPJ emissor correto.", "required": true},
    {"id": "limites_produto", "label_pt": "O responsável fiscal declara ciência de que o software orquestra e valida parâmetros, não substitui parecer contábil nem legislação municipal integral, e que a autoridade de emissão é o provedor (Focus) após envio do payload.", "required": true}
  ]'::jsonb,
  'Template alinhado ao polo fiscal interno Exeq — substituir por referência CRM/nome do contador parceiro quando houver sign-off formal.',
  DATE '2026-04-23'
)
ON CONFLICT (checklist_version) DO NOTHING;

CREATE TABLE IF NOT EXISTS automacao.tenant_fiscal_checklist_completion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  automacao_tenant_id TEXT NOT NULL,
  cnpj_emissor TEXT NOT NULL,
  checklist_version TEXT NOT NULL REFERENCES automacao.fiscal_checklist_template (checklist_version),
  answers JSONB NOT NULL DEFAULT '{}',
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_by_label TEXT NOT NULL,
  completed_by_role TEXT NULL,
  signature_note TEXT NULL,
  CONSTRAINT uq_tenant_cnpj_checklist_version UNIQUE (automacao_tenant_id, cnpj_emissor, checklist_version)
);

CREATE INDEX IF NOT EXISTS idx_tenant_fiscal_checklist_tenant
  ON automacao.tenant_fiscal_checklist_completion (automacao_tenant_id);

ALTER TABLE automacao.tenants
  ADD COLUMN IF NOT EXISTS fiscal_allow_municipio_tomador_fallback BOOLEAN NULL;

-- Alinhado a db/migrations/013_fiscal_parameter_matrix_stub.sql (CI / dev sem migrate completo)
CREATE TABLE IF NOT EXISTS automacao.fiscal_parameter_matrix_row (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matrix_version TEXT NOT NULL,
  ibge_municipio_code TEXT NOT NULL,
  codigo_servico TEXT NOT NULL,
  regime_tributario TEXT NOT NULL,
  vigencia_inicio DATE NOT NULL,
  vigencia_fim DATE NULL,
  aliquota_iss NUMERIC(10, 4) NULL,
  source_label TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_fiscal_matrix_natural UNIQUE (
    matrix_version,
    ibge_municipio_code,
    codigo_servico,
    regime_tributario,
    vigencia_inicio
  )
);

CREATE INDEX IF NOT EXISTS idx_fiscal_matrix_version_municipio
  ON automacao.fiscal_parameter_matrix_row (matrix_version, ibge_municipio_code);
