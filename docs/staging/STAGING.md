# Ambiente de staging

Objetivo: réplica **lógica** do fluxo (API + Postgres + migrações) para testar Wave 1 (checklist, modo estrito, backup/restore) **sem** produção.

---

## 1. Postgres local (recomendado)

Na raiz do repositório:

```bash
docker compose -f docker-compose.staging.yml up -d
```

Aguarde o healthcheck (`pg_isready`). Crie `.env.staging` a partir de `.env.staging.example` e ajuste senha se desejar.

---

## 2. Migrações no banco de staging

Defina `DATABASE_URL` apontando para o Postgres de staging e execute:

```bash
set DATABASE_URL=postgres://exeq_staging:exeq_staging_local_only@localhost:5433/exeq_staging
npm run migrate
```

(PowerShell: `$env:DATABASE_URL="..."` antes de `npm run migrate`.)

**Importante:** o repositório assume que o schema `automacao` e `automacao.tenants` **já existem** (criados pelo n8n ou por scripts legados). Staging “API-only” sem n8n exige criar essas estruturas antes das migrações `002+` — nesse caso use dump de um dev ou script de bootstrap (item de backlog Ops).

---

## 3. API em staging

```bash
# PowerShell: carregar variáveis do ficheiro .env.staging manualmente ou usar dotenv
$env:DATABASE_URL="postgres://..."
$env:JWT_SECRET="..."
$env:PORT="3334"
npm run dev
```

---

## 4. Correlation id (F.1)

Chamadas do n8n (ou Postman) para a API devem enviar:

`x-correlation-id: <uuid>`

O mesmo valor deve aparecer nos logs da API e ser gravado em `webhook_inbox` quando aplicável.

---

## 5. Artefatos Wave 1 relacionados

| Artefato | Caminho |
|----------|---------|
| Modo estrito | `docs/governance/DECISAO_MODO_ESTRITO.md` |
| Checklist v1 | `docs/governance/CHECKLIST_FISCAL_TEMPLATE_V1.md` |
| JSON template | `docs/governance/checklist-template-v1.json` |
| Termos V0 | `docs/legal/TERMOS_PRODUTO_V0-INTERNO.md` |
| Owners / RPO | `docs/governance/OWNERS_E_RPO.md` |
| Migração 012 | `db/migrations/012_wave1_governance_checklist_strict_terms.sql` |

---

## 6. Backup / restore (gate F.3)

Com staging em Docker:

- **Backup:** `docker exec <container> pg_dump -U exeq_staging exeq_staging > backup_staging_YYYYMMDD.sql`
- **Restore:** recriar volume ou novo DB + `psql < backup...sql`

Registrar evidência (data, executor, sucesso) em `docs/RUNBOOK_OPERACAO_WAVE1.md` quando existir, ou em ata do comitê.

---

## 7. RPO / RTO inicial

Ver valores baseline em `docs/governance/OWNERS_E_RPO.md` (ajustar após decisão de infra).
