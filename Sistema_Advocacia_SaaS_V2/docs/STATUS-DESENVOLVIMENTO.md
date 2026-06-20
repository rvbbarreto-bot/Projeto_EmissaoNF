# Status de desenvolvimento — SaaS V2

**Última atualização:** conforme entrega do time (Foundation).

## Concluído

| Item | Detalhe |
|------|---------|
| Documento RACI | `docs/RACI-FOUNDATION-2DEVS.md` |
| Seed piloto | `db/seed/pilot_foundation.sql` + `db/seed/pilot_membership.sql` |
| App Foundation | `apps/web-foundation` — Vite + React + TS, Supabase Auth (login/senha), listagem `contacts` com RLS |
| QA guia RLS | `db/qa/rls_smoke_test.md` |
| README do app | `apps/web-foundation/README.md` |
| Guia SQL único (DBA / DevOps / eng. sistemas) | `docs/GUIA-SQL-PROVISIONAMENTO-BANCO-V2.md` |

## Em progresso / depende de ambiente

| Item | Responsável | Bloqueio |
|------|-------------|----------|
| Aplicar migrações 001–004 no Supabase staging | Dev + conta Supabase | Projeto cloud criado |
| Rodar seeds + membership com UUID real | Dev | Usuário Auth criado |
| `npm install` / `npm run dev` com `.env` real | Dev | Chaves no `.env` |

## Pendente (próximas entregas)

| Item | Notas |
|------|--------|
| Teste automatizado RLS | Playwright + dois usuários ou `supabase db test` / pgTAP — não incluído neste pacote |
| ETL V1 → V2 | Script de migração de dados legados |
| Workflows n8n parametrizados por `tenant_id` | Ver `n8n/README.md` |
| Rubrica jurídica prompts v1 | Produto + Jurídico |
| UI completa (Kanban, dashboard, etc.) | Fora do escopo Foundation |

## Como atualizar este arquivo

Após cada sprint: alterar a data no topo, mover linhas de “pendente” para “concluído” com link a PR ou commit.
