# Suíte dedicada — regressão fiscal crítica (P1.7.1)

## Localização prevista

Arquivo: `tests/regression/fiscal-critical-regression.integration.test.ts`

## Objetivo

Proteger de regressões o fluxo público `/v1/invoices/*` e gates de governança fiscal antes de autorizar P2.

## Pré-requisitos

- Variável `DATABASE_URL` válida (PostgreSQL migrado).
- Tenants seed (`demo`, `other`) e usuários conforme ambiente de integração.
- Para cenários de mock: `FOCUS_GATEWAY_MODE=mock` em ambiente não-produção.
- Para cenários de produção Focus: usar processo isolado (`vitest` `forks` + env) ou testes unitários de boot já existentes.

## Execução local

```bash
npx vitest run tests/regression/fiscal-critical-regression.integration.test.ts
```

## Integração CI

Adicionar o arquivo acima ao script `test:integration` em `package.json`, garantindo ordem estável e isolamento de dados.

## Cenários obrigatórios

Referência canônica: `docs/QUALITY_GATE_AND_REGRESSION_MATRIX.md`.

### Auditoria e isolamento

Quando asserções HTTP não bastarem, usar consultas SQL diretas em transação com `app.tenant_id` definido (mesmo padrão dos testes de lifecycle existentes) sobre:

- `automacao.nf_lifecycle_audit`
- `automacao.nf_issue`
- `automacao.nf_fiscal_approval`
- `automacao.nf_client_confirmation`

## Idempotência de massa

Usar sufixos únicos:

```text
idem-fr-{timestamp}-{random}
```

## Rate limit

Fixar `RATE_LIMIT_ENABLED` / limites via env **no escopo do arquivo de teste** (`vi.stubEnv`) para evitar interferência com outros testes paralelos.
