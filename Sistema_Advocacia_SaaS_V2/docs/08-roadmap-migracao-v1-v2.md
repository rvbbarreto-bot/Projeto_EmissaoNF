# Roadmap de migração V1 → V2

## Fase 0 — Pré-requisitos (1–2 semanas)

- [ ] Aprovar este pacote arquitetural em comitê.  
- [ ] Definir hospedagem n8n/Chatwoot (manter ou migrar).  
- [ ] Conta Supabase **staging** dedicada.

## Fase 1 — Dados (2–3 semanas)

- [ ] Aplicar migrações `001`–`004` em staging.  
- [ ] Script ETL: popular `tenants` (1 linha), `tenant_branding`, `tenant_staff`, `contacts` a partir de `leads_adv` / `advogados` legados.  
- [ ] Validar triggers de comparecimento vs comportamento real do escritório piloto.

## Fase 2 — Autenticação e app (3–5 semanas)

- [ ] Implementar login Supabase Auth no React V2.  
- [ ] Telas com escopo tenant (selector se multi-membership).  
- [ ] Remover acesso anônimo a dados CRM.

## Fase 3 — Automação (2–4 semanas)

- [ ] Parametrizar workflows: `tenant_id` em cada nó Supabase.  
- [ ] Mapear `account_id` Chatwoot → `tenant_id` (tabela de config ou env).  
- [ ] Unificar ou documentar Postgres de memória LangChain.

## Fase 4 — IA humanizada (contínuo)

- [ ] Subir prompts versionados; pipeline de aprovação.  
- [ ] Medir CSAT e ajustar temperature / instruções.

## Fase 5 — Go-live piloto (1 tenant)

- [ ] Cutover em janela controlada.  
- [ ] Smoke tests + rollback plan.

## Fase 6 — Escala comercial

- [ ] Billing, limites de uso, observabilidade por tenant.  
- [ ] Playbook de onboarding (diagrama em `04-fluxos-e-diagramas.md`).

---

**Estimativas** dependem de tamanho do time; valores são ordens de grandeza para planejamento, não compromisso contratual.
