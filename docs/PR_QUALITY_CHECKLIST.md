# Checklist de qualidade — Pull Request (Exeq / Fábrica)

Use este checklist no corpo do PR ou como comentário de revisão.

## Segurança

- [ ] Nenhum segredo novo commitado; `.env*` ignorados.
- [ ] Secret scan CI verde.
- [ ] Mudanças em auth/tenant/documentadas em OpenAPI quando afetam consumidor.

## Multi-tenant

- [ ] Queries novas filtram tenant ou justificam catálogo global seguro.
- [ ] Testes cross-tenant atualizados ou novos casos adicionados.

## Fiscal / NF

- [ ] Fluxo `/v1/invoices/*`: ordem de etapas preservada.
- [ ] Suíte `tests/regression/fiscal-critical-regression.integration.test.ts` verde localmente com `DATABASE_URL`.
- [ ] Comportamento mock vs produção explícito (sem fallback silencioso).

## Banco

- [ ] Migrations idempotentes e registradas via `schema_migrations`.
- [ ] Sem ALTER destrutivo sem card + rollback documentado.

## Qualidade

- [ ] `npm run check`, `build`, `test:unit`, `test:coverage`, `test:integration`.
- [ ] Sem redução de cobertura sem justificativa referenciando `vitest.config.ts`.

## Documentação

- [ ] README / HANDOFF / matrizes atualizados quando comportamento mudar.
