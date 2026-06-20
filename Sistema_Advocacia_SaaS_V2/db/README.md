# Migrações V2 (PostgreSQL / Supabase)

**Guia único (queries completas + papéis DBA/DevOps + pendências):** [`../docs/GUIA-SQL-PROVISIONAMENTO-BANCO-V2.md`](../docs/GUIA-SQL-PROVISIONAMENTO-BANCO-V2.md)

## Ordem de execução

1. `001_core_tenant_and_vertical.sql`
2. `002_domain_crm_scheduling.sql`
3. `003_membership_and_rls.sql` — exige `auth.users`; executar em projeto Supabase com Auth habilitado
4. `004_triggers_promotion.sql`

## Pós-migração obrigatória

1. **JWT**: configurar emissão de token (Supabase Auth hook ou BFF) com claim `tenant_id` **ou** confiar apenas em `tenant_memberships` + RLS (função `user_tenant_ids()` já cobre o segundo caso).
2. **Bootstrap do primeiro tenant**: inserir linha em `tenants`, `tenant_branding`, `tenant_memberships` ligando o `auth.users` do owner (via service role ou SQL console).
3. **Testes RLS**: usar suíte automatizada (ver `docs/03-requisitos-e-nfrs.md` seção QA) — **não** aprovar produção sem prova de isolamento entre tenants.

## Notas de modelagem

- Campos `external_*` substituem o prefixo `*_chatwoot` mantendo o canal desacoplado.
- Métrica `minutos_ultima_mensagem` está na **view** `v_contact_automation_metrics` (não em coluna gerada com `NOW()`).

## Seeds e QA (Foundation)

- `seed/pilot_foundation.sql` — tenant piloto + branding + horários + staff + contact de teste.
- `seed/pilot_membership.sql` — após criar usuário Auth, preencher UUID e executar.
- `qa/rls_smoke_test.md` — roteiro manual de isolamento entre dois tenants.
