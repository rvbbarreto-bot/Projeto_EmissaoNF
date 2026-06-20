# P1.1 - Matriz de Isolamento Multi-Tenant

## Estratégia adotada

- Camada HTTP: resolução obrigatória de tenant (`x-tenant-id`) com bloqueio de tenant não ativo.
- Camada aplicação: `withTenantTransaction` define `app.tenant_id` para queries transacionais.
- Camada banco: RLS com policy por `current_setting('app.tenant_id')` em tabelas críticas multi-tenant.
- Camada testes: regressão de cross-tenant para impedir leitura/acesso entre tenants.

## Matriz por tabela/domínio

| Schema | Tabela | tenant_id | Classificação | Proteção atual | Observação |
|---|---|---|---|---|---|
| public | tenants | `id` (catálogo) | não aplicável | validação de status no middleware | catálogo central |
| public | charges | `tenant_id UUID` | com RLS | `charges_tenant_isolation` + FORCE RLS | crítico billing |
| public | webhook_inbox | `tenant_id UUID` | com RLS | `webhook_inbox_tenant_isolation` + FORCE RLS | entrada externa |
| public | billing_tenant_link | `public_tenant_id UUID` | com filtro manual | join por tenant em repositório | vínculo portal |
| automacao | tenants | `id TEXT` | com filtro manual | bloqueio `ativo` no middleware portal | catálogo legado |
| automacao | notas_fiscais | `tenant_id TEXT` | com filtro manual | acesso via contexto tenant portal | legado texto |
| automacao | fiscal_profile | `tenant_id UUID` | com RLS | policy `fiscal_profile_tenant_isolation` | P1.1 |
| automacao | municipal_tax_rule | `tenant_id UUID` | com RLS | policy `municipal_tax_rule_tenant_isolation` | P1.1 |
| automacao | fiscal_event | `tenant_id UUID` | com RLS | policy `fiscal_event_tenant_isolation` | P1.1 |
| automacao | fiscal_audit_log | `tenant_id TEXT` | com filtro manual | inserção/consulta filtrada por tenant | evolução futura p/ UUID |
| automacao | nf_issue | `tenant_id UUID` | com RLS | policy `nf_issue_tenant_isolation` | P1.1 |
| automacao | nf_issue_queue | `tenant_id UUID` | com RLS | policy `nf_issue_queue_tenant_isolation` | P1.1 |
| automacao | nf_client_confirmation | `tenant_id UUID` | com RLS | policy `nf_client_confirmation_tenant_isolation` | P1.1 |
| automacao | nf_fiscal_approval | `tenant_id UUID` | com RLS | policy `nf_fiscal_approval_tenant_isolation` | P1.1 |
| automacao | nf_payload_snapshot | `tenant_id UUID` | com RLS | policy `nf_payload_snapshot_tenant_isolation` | P1.1 |
| automacao | nf_provider_response | `tenant_id UUID` | com RLS | policy `nf_provider_response_tenant_isolation` | P1.1 |
| automacao | nf_lifecycle_audit | `tenant_id UUID` | com RLS | policy `nf_lifecycle_audit_tenant_isolation` | P1.1 |
| portal | cliente | `tenant_id TEXT` | com filtro manual | validação por tenant no repositório | texto legado |
| portal | membership | `tenant_id TEXT` | com filtro manual | query de login + vínculo tenant | texto legado |

## Riscos residuais declarados

1. Tabelas legadas com `tenant_id TEXT` não usam RLS por cast/compatibilidade.
2. Migração futura recomendada: normalizar `tenant_id` legado para `UUID`.
3. Operações administrativas devem manter consulta explícita por tenant mesmo com RLS.

