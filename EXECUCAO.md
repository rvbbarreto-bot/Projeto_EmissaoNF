# Projeto pronto para executar

## 0. Desenvolvimento ativo do produto (gestão)

- **Time, war room e priorização:** `docs/internal/GESTAO_TIME_WAR_ROOM_PRIORIZACAO.md`  
- **Ciclo 1 — entregas executáveis e checklist:** `docs/internal/PRODUTO_DEV_ATIVO_CICLO1.md`  
- **Comité Ciclo 1 + PO + consultores (entrega / “zerar” planilha):** `docs/internal/ALINHAMENTO_COMITE_CICLO1_ENTREGA.md`  
- **Prioridade pós-aprovação cliente (OPS / QA / B.2 / C.2):** `docs/internal/PO_PRIORIDADE_POS_APROVACAO_CLIENTE.md`  
- **RT — emissão determinística (plano + impacto, cliente):** `docs/internal/RT_DETERMINISTICO_PLANO_IMPACTO_REAPROVEITAMENTO.md` · mig. `014` · módulo `src/modules/rt-fiscal-deterministic/`  
- **Planilha consolidada (estado por linha):** `docs/project/PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv`  
- **Prova rápida do gate (C1-01):** `npm run verify:pre-emit` (ver `.env.example` — `VERIFY_AUTOMACAO_TENANT_ID`, chave interna, URL base)

## 1. Pré-requisitos

- Node.js **20+** (recomendado 22)
- PostgreSQL **acessível** (só obrigatório para API + migrações + teste de integração)

## 2. Instalar e validar (sempre)

Na raiz do repositório:

```bash
npm install
npm run check   # TypeScript (src/)
npm test        # unitários + smoke V12 (sem integração Postgres)
```

- `npm run check` — TypeScript sem emitir (`tsc --noEmit`).
- `npm test` — testes unitários + smoke do workflow V12 (**exclui** `*.integration.test.ts`).

## 3. Variáveis de ambiente (API)

Copie `.env.example` para `.env` e preencha (pool Postgres, JWT, etc.). Sem `.env` válido, `npm run dev` pode falhar ao conectar no banco.

## 4. Migrações do banco (ordem sugerida)

Execute no **mesmo** Postgres usado pela API / n8n:

```bash
npm run migrate
```

Ou aplique manualmente os arquivos em `db/migrations/` na ordem numérica (incluindo **`007_descricao_competencia_check.sql`** para a feature V12, **`008`–`010`** para portal/billing e processamento de inbox, **`012_wave1_governance_checklist_strict_terms.sql`** para modo estrito, checklist v1 e termos no `automacao.tenants`, **`014_rt_deterministic_fiscal_profile_and_rules.sql`** (RT) e **`015_nf_lifecycle_issue_queue_audit.sql`** (ciclo de NF: estados, confirmação, fila, snapshot, auditoria).

## 5. API (opcional)

```bash
npm run dev
```

Build de produção:

```bash
npm run build   # emite dist/
npm start
```

## 6. n8n — workflow NFS-e V12

1. No n8n: **Import** do arquivo `workflows/Emissor_NF_V12_Descricao_Competencia.json`.
2. Associe credenciais **Postgres** / **HTTP** / **Redis** conforme seu ambiente.
3. Após migração **007**, ajuste por tenant se quiser validação:
   - `descricao_competencia_check` = `off` (padrão, igual V11) | `warn` | `block`.

## 7. Manutenção TS ↔ n8n (regra descrição × competência)

1. Edite `src/modules/nf-emissao/descricao-competencia-check.ts` + testes.
2. Espelhe em `scripts/v12-descricao-competencia-n8n.js`.
3. Rode: `node scripts/patch-v12-descricao-competencia-workflow.mjs`
4. Reimporte o JSON no n8n ou substitua o workflow.

## 8. Staging e governança SaaS (Wave 1)

- **Subir Postgres de staging (Docker):** `docker compose -f docker-compose.staging.yml up -d` — detalhes em `docs/staging/STAGING.md`.
- **Variáveis:** copie `.env.staging.example` para `.env.staging` (não commitar).
- **Decisão modo estrito:** `docs/governance/DECISAO_MODO_ESTRITO.md`.
- **Checklist fiscal v1:** `docs/governance/CHECKLIST_FISCAL_TEMPLATE_V1.md` + JSON `docs/governance/checklist-template-v1.json`.
- **Termos placeholder (jurídico):** `docs/legal/TERMOS_PRODUTO_V0-INTERNO.md` (`TOS-SAAS-2026-04-23-INT`).
- **Owners e RPO/RTO:** `docs/governance/OWNERS_E_RPO.md` (preencher nomes).

## 9. Teste de integração multi-tenant (opcional)

Exige `DATABASE_URL` no `.env` e schema/migrações aplicadas (multi-tenant + webhook / status). Se o Postgres não estiver acessível ou faltar seed (`demo` / `other`), os casos marcam **skip** em vez de falhar a suíte.

```bash
npm run test:integration
```

## 10. APIs internas — governança de emissão (Wave 1)

Chamadas a partir do **n8n** (ou Postman): use sempre `x-correlation-id` (UUID) + `x-internal-key`.

| Método | Caminho | Descrição |
|--------|---------|-----------|
| `POST` | `/internal/emission-governance/pre-emit-check` | Body JSON: `{ "automacao_tenant_id", "cnpj_emissor" }`. Resposta: `ok`, `strict`, `blocked_codes` (se bloqueado). |
| `POST` | `/internal/emission-governance/checklist-completion` | Grava conclusão do checklist (valida itens obrigatórios). Ver `docs/governance/checklist-template-v1.json`. |
| `POST` | `/internal/emission-governance/accept-terms` | Body: `{ "automacao_tenant_id", "terms_version", "accepted_by_label" }`. |

Chave: defina `INTERNAL_AUTOMACAO_KEY` ou reutilize `FISCAL_INTERNAL_KEY` (mesmo valor no header `x-internal-key`).

| `POST` | `/internal/rt-fiscal/resolve` | RT determinístico: body `{ "automacao_tenant_id", "cnpj", "competencia" (YYYY-MM-DD), "municipio_codigo_ibge", "codigo_servico" }`. Validação **Fase 2** (Zod): `400` com `blocked_codes: ["RT_VALIDATION_FAILED"]` e `validation_issues[]` (`RT_INVALID_*`). Resposta `ok`, alíquota/regra se sucesso; grava `automacao.nf_emission_log`. Requer mig. **014**. |
| `POST` | `/internal/rt-fiscal/focus-payload-preview` | **Payload Builder v1:** body com `valor_servico`, mesmos campos geográficos do resolve + objeto `rt_resolve` (`ok: true`). Resposta: `focus_payload` (`exeq.focus_br_nfse.v1`) + **`nt_readiness`** (`exeq.nt_readiness.v0`, lacunas NT para F1b). Não chama Focus. |

**Ciclo de vida NF (implantação contábil — `docs/internal/DIAGNOSTICO_IMPLANTACAO_NFSE_BAIXO_NIVEL_BACKEND.md`):** `x-internal-key` + mig. **015**. Ordem típica: `POST /internal/nf-lifecycle/issues` → `PATCH /issues/:id` → `POST /issues/:id/request-client-confirmation` → `POST /issues/:id/client-confirm` → `POST /issues/:id/submit-fiscal-review` → `POST /issues/:id/fiscal-approve` → `POST /issues/:id/enqueue` → `POST /issues/:id/process-mock-success` (simula worker + payload + resposta; produção: worker real). `GET /issues/:id?tenant_id=`. Idempotência: criação por `idempotency_key` + `tenant_id`; enfileiramento idempotente por nota.

**E2E (Postgres):** com `DATABASE_URL` e após `npm run migrate`, `npm run test:integration:nf-lifecycle` (também incluído em `npm run test:integration`).

**Admin interno** (`PLATFORM_ADMIN_TOKEN` + header `x-platform-admin-token`):

| `GET` | `/internal/admin/health` | Ping no Postgres + latência |
| `GET` | `/internal/admin/tenants?limit=100` | Lista `public.tenants` |
| `POST` | `/internal/admin/tenants/:tenantId/suspend` | Body opcional `{ "reason" }` (UUID do tenant) |
| `POST` | `/internal/admin/automacao-tenants` | Body: `{ "slug", "nome", "commercial_pilot_assisted"?: boolean }` — cria `automacao.tenants` (strict conforme RD-01). |
| `GET` | `/internal/admin/metrics` | Processo + memória + ping DB (F.2 mínimo). |
| `GET` | `/internal/admin/fiscal-audit-log?limit=&tenant_id=&ref_nf=` | Lista `automacao.fiscal_audit_log` (C.1 mínimo; requer mig. 006). |
| `POST` | `/internal/admin/fiscal-matrix/csv-preview` | Body `{ "csv_text" }` — valida CSV matriz fiscal sem gravar (B.2; ver `API_MATRIZ_FISCAL_CSV_B2.md`). |
| `POST` | `/internal/admin/fiscal-matrix/csv-apply` | Body `{ "csv_text" }` — upsert em `automacao.fiscal_parameter_matrix_row` (mig. **013**). |
| `GET` | `/internal/admin/rt-fiscal/fiscal-profiles?tenant_id=&cnpj=&status=&limit=` | Lista `automacao.fiscal_profile` (RT mig. **014**). |
| `POST` | `/internal/admin/rt-fiscal/fiscal-profiles` | Cria versão nova em **RASCUNHO**: `automacao_tenant_id`, `cnpj`, `regime_tributario`, `codigo_servico_padrao`, `municipio_prestacao_padrao` (IBGE), `catalog_version?`. |
| `PATCH` | `/internal/admin/rt-fiscal/fiscal-profiles/:profileId` | Body `{ "automacao_tenant_id", "status", "aprovado_por"? }` — máquina de estados (ex.: APROVADO exige `aprovado_por`). |
| `GET` | `/internal/admin/rt-fiscal/municipal-rules?tenant_id=&catalog_version=&status=&limit=` | Lista `automacao.municipal_tax_rule`. |
| `POST` | `/internal/admin/rt-fiscal/municipal-rules` | Upsert por chave natural + vigência: alíquota 0–0,30 (BD); resolvedor aplica teto adicional (ver abaixo). |
| `GET` | `/internal/admin/rt-fiscal/nf-emission-log?tenant_id=&limit=` | Lista `automacao.nf_emission_log` (auditoria por tentativa de emissão). |
| `GET` | `/internal/admin/rt-fiscal/fiscal-events?tenant_id=&status=&limit=` | Lista `automacao.fiscal_event` (F4; filtro `status`: OPEN, ACK, RESOLVED). |
| `PATCH` | `/internal/admin/rt-fiscal/fiscal-events/:eventId` | Body `{ "automacao_tenant_id", "status" }` — OPEN→ACK|RESOLVED, ACK→RESOLVED. |

**RT — teto de alíquota no resolvedor:** variável opcional `RT_FISCAL_MAX_ISS_ALIQUOTA` (default **0,05**). Valores acima bloqueiam em `/internal/rt-fiscal/resolve` com `RT_ALIQUOTA_EXCEEDS_CAP` (até **0,30** se configurado).

**Glossário códigos (C.2):** `docs/support/FISCAL_GOVERNANCE_CODES_GLOSSARY_V1.md`.

**OpenAPI público:** `GET /v1/openapi.json` (E.5 mínimo; sem rate limit no processo — usar gateway).

## 11. Job: processar fila de webhooks

Processar fila de webhooks (cron / n8n), no mesmo host onde a API roda e com `DATABASE_URL` válido:

```bash
npm run job:webhook-inbox
```

Opcional: `WEBHOOK_PROCESS_TENANT_IDS` (UUIDs separados por vírgula) e `WEBHOOK_PROCESS_LIMIT` (default 25, máx. 100). Sem `WEBHOOK_PROCESS_TENANT_IDS`, o job percorre todos os tenants `active` em `public.tenants`.

Detalhes adicionais: `docs/internal/API_WAVE1_GOVERNANCE.md`. Integração n8n (runbook): `docs/internal/N8N_INTEGRACAO_WAVE1.md`.
Snippets:
- `workflows/snippets/wave1-governance-gate.js` (gate Wave1),
- `workflows/snippets/rt-fiscal-resolve-gate.js` (resolve RT),
- `workflows/snippets/wave1-rt-focus-chain-gate.js` (**cadeia única recomendada em produção**: governança + resolve RT + preview payload).
IF final recomendado na cadeia única: `governance_ok === true && rt_fiscal_ok === true && focus_payload_preview_ok === true`.

**RT — eventos de alerta:** em bloqueios de negócio do resolve, a API pode inserir `automacao.fiscal_event` (`tipo_evento`: `RT_RESOLVE_BLOCKED`). Desligar: `RT_FISCAL_EVENTS_ENABLED=0`.

## 12. CI e schema mínimo para testes de governança

Em **Pull Request**, o GitHub Actions (`.github/workflows/ci.yml`) corre unitários (`npm run test:ci`) e um job com **Postgres 16** que aplica `scripts/governance-integration-init.sql` e executa `npm run test:integration:governance` (apenas `emission-governance-wave1.integration.test.ts`).

Localmente, com `DATABASE_URL` e sem schema `automacao` completo do n8n:

```bash
npm run ci:db:governance
npm run test:integration:governance
```

**Seed portal:** com `SEED_COMMERCIAL_PILOT_ASSISTED=1`, novos `automacao.tenants` criados pelo seed usam `strict_emission_enabled = true` (decisão RD-01); requer coluna da migração **012** (ou o script acima).

**Mock provisionamento:** `POST /v1/tenants/provision/mock` com JSON `{ "commercial_pilot_assisted": true }` devolve `strict_emission_enabled_default: true` (contrato até existir persistência real).
