-- RT determinístico: perfil fiscal por CNPJ + catálogo municipal + log de emissão + eventos.
-- Pré-requisito: schema automacao e tabela automacao.tenants.
-- Idempotente. Não remove fiscal_parameter_matrix_row (coexistência / migração futura).

-- ---------------------------------------------------------------------------
-- 4.1 fiscal_profile (por CNPJ, multi-tenant)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.fiscal_profile (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  cnpj TEXT NOT NULL,
  regime_tributario TEXT NOT NULL,
  cnae TEXT NULL,
  codigo_servico_padrao TEXT NOT NULL,
  natureza_operacao TEXT NULL,
  municipio_prestacao_padrao TEXT NOT NULL,
  catalog_version TEXT NOT NULL DEFAULT 'default',
  status TEXT NOT NULL DEFAULT 'RASCUNHO',
  versao INTEGER NOT NULL DEFAULT 1,
  aprovado_por TEXT NULL,
  aprovado_em TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fiscal_profile_status_ck CHECK (
    status IN ('RASCUNHO', 'EM_VALIDACAO', 'APROVADO', 'BLOQUEADO')
  ),
  CONSTRAINT fiscal_profile_cnpj_digits_ck CHECK (cnpj ~ '^[0-9]{14}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_fiscal_profile_tenant_cnpj_versao
  ON automacao.fiscal_profile (tenant_id, cnpj, versao);

CREATE INDEX IF NOT EXISTS idx_fiscal_profile_tenant_status
  ON automacao.fiscal_profile (tenant_id, status);

COMMENT ON TABLE automacao.fiscal_profile IS
  'RT: perfil fiscal pré-validado por CNPJ; apenas status APROVADO participa da emissão determinística.';

-- ---------------------------------------------------------------------------
-- 4.2 municipal_tax_rule (catálogo com vigência)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.municipal_tax_rule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  catalog_version TEXT NOT NULL DEFAULT 'default',
  municipio_codigo_ibge TEXT NOT NULL,
  municipio_nome TEXT NULL,
  uf CHAR(2) NULL,
  codigo_servico TEXT NOT NULL,
  aliquota_iss NUMERIC(10, 4) NOT NULL,
  retencao_padrao BOOLEAN NOT NULL DEFAULT FALSE,
  regime_aplicavel TEXT NOT NULL,
  data_inicio_vigencia DATE NOT NULL,
  data_fim_vigencia DATE NULL,
  status TEXT NOT NULL DEFAULT 'ATIVO',
  versao INTEGER NOT NULL DEFAULT 1,
  aprovado_por TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT municipal_tax_rule_status_ck CHECK (status IN ('ATIVO', 'INATIVO')),
  CONSTRAINT municipal_tax_rule_ibge_ck CHECK (municipio_codigo_ibge ~ '^[0-9]{6,7}$'),
  CONSTRAINT municipal_tax_rule_aliquota_ck CHECK (aliquota_iss >= 0 AND aliquota_iss <= 0.30)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_municipal_tax_rule_natural
  ON automacao.municipal_tax_rule (
    tenant_id,
    catalog_version,
    municipio_codigo_ibge,
    codigo_servico,
    regime_aplicavel,
    data_inicio_vigencia
  );

CREATE INDEX IF NOT EXISTS idx_municipal_tax_rule_lookup
  ON automacao.municipal_tax_rule (tenant_id, catalog_version, municipio_codigo_ibge, codigo_servico, regime_aplicavel);

COMMENT ON TABLE automacao.municipal_tax_rule IS
  'RT: catálogo municipal aprovado; apenas ATIVO + vigência válida entra no FiscalRuleResolver.';

-- ---------------------------------------------------------------------------
-- 4.3 nf_emission_log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.nf_emission_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  cnpj TEXT NOT NULL,
  municipio_codigo_ibge TEXT NOT NULL,
  codigo_servico TEXT NOT NULL,
  aliquota_aplicada NUMERIC(10, 4) NULL,
  regra_id UUID NULL REFERENCES automacao.municipal_tax_rule (id) ON DELETE SET NULL,
  regra_versao INTEGER NULL,
  fiscal_profile_id UUID NULL REFERENCES automacao.fiscal_profile (id) ON DELETE SET NULL,
  payload_enviado JSONB NULL,
  status TEXT NOT NULL,
  mensagem_retorno TEXT NULL,
  correlation_id TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT nf_emission_log_status_ck CHECK (status IN ('SUCESSO', 'ERRO', 'BLOQUEADO'))
);

CREATE INDEX IF NOT EXISTS idx_nf_emission_log_tenant_created
  ON automacao.nf_emission_log (tenant_id, created_at DESC);

COMMENT ON TABLE automacao.nf_emission_log IS
  'RT: evidência por emissão (payload, regra, versão, correlação).';

-- ---------------------------------------------------------------------------
-- 4.4 fiscal_event (alertas — Fase 3 pode popular)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automacao.fiscal_event (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES automacao.tenants (id) ON DELETE CASCADE,
  tipo_evento TEXT NOT NULL,
  severidade TEXT NOT NULL DEFAULT 'LOW',
  descricao TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  metadata JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fiscal_event_severidade_ck CHECK (severidade IN ('LOW', 'MEDIUM', 'HIGH')),
  CONSTRAINT fiscal_event_status_ck CHECK (status IN ('OPEN', 'ACK', 'RESOLVED'))
);

CREATE INDEX IF NOT EXISTS idx_fiscal_event_tenant_open
  ON automacao.fiscal_event (tenant_id, status, created_at DESC);

COMMENT ON TABLE automacao.fiscal_event IS
  'RT Fase 3: alertas de inconsistência; severidade HIGH pode integrar bloqueio em política futura.';
