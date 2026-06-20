# Revisão de arquitetura de banco — schema `automacao` e integração n8n

Este documento consolida análise de DBA/desenvolvimento sobre o uso do PostgreSQL no fluxo de emissão NF (n8n), com foco em segurança, performance e manutenção. Não substitui auditoria de segurança formal nem parecer fiscal.

## 1. Panorama arquitetural

- **Dois mundos de dados**: o repositório aplica migrações em `public` (`001_init_multi_tenant_rls.sql` — tenants, charges, RLS) enquanto o **n8n** opera em **`automacao.*`**, definido fora deste repositório ou complementado por migrações dedicadas (`002`, `003`).
- **Risco de fragmentação**: políticas de segurança (RLS) do SaaS core não se aplicam automaticamente ao schema `automacao`; é necessário **modelo explícito de permissões** no papel do usuário usado pelo n8n.

## 2. Segurança

### 2.1 Interpolação de strings em SQL (n8n)

Várias queries usam `{{ $json.... }}` embutido na string SQL. Isso:

- **Funciona** para valores controlados, mas **não é o mesmo que bind parameters**: caracteres especiais em `chat_id`, textos livres ou payloads maliciosos podem quebrar aspas ou, em cenários extremos, ampliar superfície de injeção se algum campo não for sanitizado no Code node.

**Melhorias recomendadas**

1. **Funções PostgreSQL** (`SECURITY DEFINER` com cuidado) que recebam poucos parâmetros tipados e encapsulem UPDATE/INSERT em `contexto_nf` e `notas_fiscais`.
2. **Validação rígida** nos nós Code (já há `sqlStr` / escape em partes do fluxo) para qualquer valor que entre em SQL.
3. **Usuário dedicado** ao n8n com `GRANT` mínimo: apenas `USAGE` no schema `automacao` e `SELECT/INSERT/UPDATE/DELETE` nas tabelas necessárias — sem `SUPERUSER`, sem `BYPASSRLS` sem necessidade.

### 2.2 Segredos em colunas

Colunas como `focus_token` e `openai_api_key` em `automacao.tenants` concentram segredos. Recomendações:

- Criptografia em repouso (disciplina de backup) e **rotação** de tokens.
- Evitar logar linhas completas do tenant em debug de execução n8n.

### 2.3 Política fiscal (RTC)

Colunas adicionadas em `002_automacao_tenant_fiscal.sql` (`fiscal_engine_enabled`, taxas, datas) são **parâmetros de negócio**: alterações devem ser auditadas (quem mudou, quando).

## 3. Performance

### 3.1 Resolver Tenant SaaS

A query faz `LEFT JOIN automacao.tenants` com `OR` entre instância e telefone, `ORDER BY` e `LIMIT 1`.

- **Gargalo típico**: full scan em `tenants` se não houver índice alinhado aos predicados.
- **Migração `003_automacao_indexes_perf.sql`**: índices parciais em `whatsapp_instance` (com `ativo`) e expressão em `regexp_replace(...)` para o ramo de telefone, mais índices em `notas_fiscais(referencia_externa)` e `contexto_nf(chat_id)`.

### 3.2 Manutenção

- `ANALYZE automacao.tenants` após cargas grandes.
- Revisar **plano de execução** (`EXPLAIN ANALYZE`) da resolução de tenant em produção.

## 4. Integridade e modelo

- **`referencia_externa`** em `notas_fiscais`: deve ser **única** na aplicação; o fluxo usa `WHERE NOT EXISTS` no INSERT — constraint `UNIQUE` no banco evita corrida entre execuções paralelas.
- **`automacao.tenants`**: garantir que `ativo` e chaves de roteamento (instância/número) tenham semântica clara para não haver **dois tenants ativos** competindo pelo mesmo critério.

## 5. Pré-validador v3.3.0 e `payload_focus_debug.fiscal_*`

O nó **AJUSTE SÊNIOR | Pré-validar Payload Focus1** passa a incluir:

- `payload_focus_debug.fiscal_motor`: objeto estruturado (modo resolvido, fallback, resumo de linhas do audit trail).
- `payload_focus_debug.fiscal_debug_paragraph`: texto único para leitura humana / logs.

Isso **não altera** o JSON enviado à Focus (`payload_focus`); apenas enriquece debug e rastreabilidade quando o nó **Fiscal | Motor seguro (RTC)** rodou antes e injetou `fiscal_*` no item.

---

*Última revisão: alinhada às migrações 002/003 e ao workflow Emissor NF V10.*
