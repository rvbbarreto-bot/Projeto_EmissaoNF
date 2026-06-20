-- Índices e notas de performance para o schema `automacao` (n8n / WhatsApp / NF).
-- Pré-requisito: tabelas já existentes. Executar após baseline do schema automacao.
-- Em produção pesada, avaliar CREATE INDEX CONCURRENTLY fora da transação única do migrate.

-- Resolver Tenant SaaS: JOIN por instância WhatsApp (predicado mais seletivo no ORDER BY)
CREATE INDEX IF NOT EXISTS idx_automacao_tenants_whatsapp_instance_ativo
  ON automacao.tenants (whatsapp_instance)
  WHERE ativo = TRUE;

-- Segundo ramo do resolver (telefone): índice na coluna crua.
-- Nota: expressão com regexp_replace não é IMMUTABLE no Postgres → não pode indexar diretamente em migrations via btree.
CREATE INDEX IF NOT EXISTS idx_automacao_tenants_sender_digits_ativo
  ON automacao.tenants (whatsapp_sender_number)
  WHERE ativo = TRUE
    AND COALESCE(whatsapp_sender_number, '') <> '';

-- Atualizar retorno NF / idempotência de solicitação por referência externa
CREATE INDEX IF NOT EXISTS idx_automacao_notas_fiscais_referencia_externa
  ON automacao.notas_fiscais (referencia_externa);

-- Contexto de conversa por chat_id (SELECT/UPSERT/DELETE no fluxo)
CREATE INDEX IF NOT EXISTS idx_automacao_contexto_nf_chat_id
  ON automacao.contexto_nf (chat_id);
