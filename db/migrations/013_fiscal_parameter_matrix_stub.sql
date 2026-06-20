-- Wave 2 stub: matriz fiscal versionada (B.1) — estrutura mínima para evolução sem bloquear deploys Wave 1.
-- Pré-requisito: schema automacao (n8n ou bootstrap CI).
-- Idempotente.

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

COMMENT ON TABLE automacao.fiscal_parameter_matrix_row IS
  'Wave 2 B.1: linhas versionadas de parâmetros fiscais; motor B.3 resolve 0/1/>1 matches.';
