-- Bootstrap mínimo do schema `automacao` para Postgres vazio (Docker local / CI).
-- As migrations seguintes (002+) assumem `automacao.tenants` já existente (baseline histórico n8n).
-- Idempotente.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS automacao;

CREATE TABLE IF NOT EXISTS automacao.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true
);

-- Alinha UUID do tenant demo ao seed em `001_init_multi_tenant_rls.sql` (public.tenants).
INSERT INTO automacao.tenants (id, slug, nome, ativo)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'demo',
  'Tenant Demo',
  true
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO automacao.tenants (id, slug, nome, ativo)
VALUES (
  '00000000-0000-4000-8000-000000000002',
  'other',
  'Tenant Other (testes)',
  true
)
ON CONFLICT (slug) DO NOTHING;

-- Colunas usadas por índices em `003_automacao_indexes_perf.sql` e resolução de tenant (fluxo n8n legado).
ALTER TABLE automacao.tenants
  ADD COLUMN IF NOT EXISTS whatsapp_instance TEXT NULL;

ALTER TABLE automacao.tenants
  ADD COLUMN IF NOT EXISTS whatsapp_sender_number TEXT NULL;

-- Baseline mínimo das tabelas esperadas antes de `003`/`004` (produção costuma vir do n8n).
CREATE TABLE IF NOT EXISTS automacao.notas_fiscais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referencia_externa TEXT,
  chat_id TEXT,
  tipo_documento TEXT,
  ambiente TEXT,
  data_emissao TIMESTAMPTZ,
  data_competencia DATE,
  natureza_operacao TEXT,
  cpf_cnpj_tomador TEXT,
  nome_tomador TEXT,
  descricao_servico TEXT,
  valor_servicos NUMERIC(18, 2),
  status_emissao TEXT,
  status_focus TEXT,
  numero_nfse TEXT,
  codigo_verificacao TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS automacao.contexto_nf (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
