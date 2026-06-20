# Hand-off — Projeto Emissão NF (P1 estabilização técnica)

Este guia permite subir o backend **sem dependência de conhecimento oral**. Pré-requisitos: Node.js 22+ (recomendado), Docker Desktop (ou Docker Engine + Compose), Git.

## 1. Clonar e dependências

```bash
git clone <url-do-repositorio>
cd <pasta-do-projeto>
npm ci
```

## 2. Variáveis de ambiente

```bash
cp .env.example .env
```

Edite `.env` e defina pelo menos:

- `JWT_SECRET` — segredo forte (não reutilizar valores de exemplo).
- `DATABASE_URL` — URL Postgres (ver secção Docker abaixo).
- `WEBHOOK_INBOX_SECRET` — valor forte se usar webhooks (obrigatório em `NODE_ENV=production`).
- Focus: em desenvolvimento use `FOCUS_GATEWAY_MODE=mock`. Em produção defina explicitamente `live` ou `mock`; com `live`, preencha `FOCUS_API_BASE_URL` e `FOCUS_API_TOKEN`.

**Rotação:** qualquer segredo que tenha sido commitado por engano deve ser considerado comprometido — gere novos valores antes do go-live.

## 3. Banco local (Docker)

```bash
docker compose up -d
docker compose ps
```

URL sugerida alinhada ao `docker-compose.yml` deste repositório:

`postgres://exeq_local:exeq_local_dev_only@localhost:55432/emissao_nf`

## 4. Migrations

```bash
npm run migrate
```

As migrations são controladas por `public.schema_migrations` (nome, checksum, status, tempo e erro). A segunda execução deve resultar em `SKIP` sem reaplicar.

## 5. Subir a API

```bash
npm run dev
```

Porta padrão: **3000** (sobrescreva com `PORT` no `.env`).

## 6. Verificações rápidas

```bash
curl -s http://localhost:3000/health
curl -s http://localhost:3000/v1/openapi.json | head -c 200
```

## 7. Testes (CI / local)

```bash
npm run check
npm run build
npm run test:unit
npm run test:coverage
```

Com `DATABASE_URL` configurado e schema aplicado:

```bash
npm run test:integration
```

## 8. Fluxo fiscal público (`/v1/invoices`)

Ordem obrigatória para emissão real:

1. `POST /v1/invoices` — cria rascunho.
2. `POST /v1/invoices/:id/validate` — apenas validação técnica + pedido de confirmação ao cliente.
3. `POST /v1/invoices/:id/confirm` — confirmação explícita do cliente (`confirmation_text`).
4. `POST /v1/invoices/:id/submit-fiscal-review` — entra em revisão fiscal.
5. `POST /v1/invoices/:id/fiscal-approve` — aprovação fiscal (perfis `fiscal_approver`, `owner` ou `admin`).
6. `POST /v1/invoices/:id/send` — enfileira e chama o provedor; respeita gate pré-emissão (checklist/termos quando `strict_emission_enabled`).

Em modo mock, a resposta de envio inclui `emission_simulated: true`. Em `NODE_ENV=production`, emissão com gateway Focus simulado é recusada com erro explícito.

## 9. CI

Workflow em `.github/workflows/ci.yml` — mantenha verde antes de merge.

## 10. Segurança e governança operacional

- `RATE_LIMIT_*` controla limites por tipo de rota (`auth`, `webhook`, `invoices`, `internal`).
- CI executa secret scan com `gitleaks` (`.github/workflows/ci.yml` + `.gitleaks.toml`).
- Tenant com status diferente de `active` (ou tenant automação `ativo=false`) é bloqueado nas rotas operacionais.
- Matriz completa de isolamento: `docs/MULTI_TENANT_ISOLATION_MATRIX.md`.
- Procedimento formal de migration: `docs/MIGRATIONS_GOVERNANCE.md`.
