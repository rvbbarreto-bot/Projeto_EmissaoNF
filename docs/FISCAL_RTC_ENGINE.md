# Motor fiscal (RTC / NFS-e nacional)

## Objetivo

Fornecer **cálculo e trilha de auditoria** independentes do emissor (Focus/n8n), com **Strategy** por regime, permitindo:

- `legacy_nfse_nacional`: documentar o modelo atual (ISS / totTrib).
- `rtc_declarativo_2026`: destaque declaratório IBS/CBS com alíquotas **parametrizadas por tenant**.

## Isolamento multi-tenant

- `TaxEngine.calculate` exige `input.tenantId === config.tenantId`.
- Alíquotas RTC (`rtcRates`) vêm de **configuração do tenant**, nunca de variável global.

## Integração futura

1. Resolver `FiscalEngineMode` por **data de competência** + feature flag no cadastro do tenant.
2. Persistir `FiscalAuditTrail` na tabela de notas (JSONB) com `tenant_id` e `referencia_externa`.
3. Mapear `FiscalLine` para o **grupo IBSCBS** da DPS conforme **NT vigente e XSD** (Anexo VI).

## Factory e modo seguro

- `resolveFiscalEngineMode(competenceDate, policy)` — escolhe legado vs RTC conforme **data** e **perfil** (`forceLegacyOnly`, `rtcDeclarativeEffectiveFrom`).
- `SafeFiscalEngine.calculateSafe` — executa o motor; se **faltar taxa RTC**, **exceção no RTC** ou **force legacy**, cai para **legado** com log estruturado (`FISCAL_FALLBACK_*`, `FISCAL_RTC_ENGINE_FAILED`).

## Testes

```bash
npm test
```

- `tests/fiscal-engine/tax-engine.test.ts` — núcleo Strategy.
- `tests/fiscal-engine/fiscal-policy-factory.test.ts` — Factory por data/tenant.
- `tests/fiscal-engine/safe-fiscal-engine.test.ts` — fallback e anti-quebra.
- `tests/fiscal-engine/fixtures/mock-tenants.ts` — políticas mock.

## Riscos normativos

Alíquotas e arredondamento devem seguir **NT oficial e leiaute**; o código usa arredondamento simples 2 casas até integração com a regra da NT.
