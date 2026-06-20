# Tutorial — como subir o projeto (cliente técnico)

**Projeto:** automacao-cobranca-saas-core  
**Objetivo:** subir API + banco em ambiente do cliente (homologação ou produção assistida).

---

## 1) Requisitos mínimos

- Node.js 20+ (recomendado 22)
- npm 10+
- PostgreSQL 14+ (recomendado 16)
- Acesso à base via `DATABASE_URL`
- Git (para clonar o repositório)

---

## 2) Clonar e preparar

```bash
git clone <URL_DO_REPOSITORIO>
cd Projeto_EmissaoNF
npm install
```

---

## 3) Configurar variáveis de ambiente

1. Copiar `.env.example` para `.env`
2. Preencher no mínimo:

```env
JWT_SECRET=<segredo-forte>
PORT=3333
DATABASE_URL=postgres://user:pass@host:5432/database
PG_POOL_MAX=20

FISCAL_INTERNAL_KEY=<chave-interna>
INTERNAL_AUTOMACAO_KEY=<chave-interna-ou-mesma-do-fiscal>
PLATFORM_ADMIN_TOKEN=<token-admin-interno>

RT_FISCAL_MAX_ISS_ALIQUOTA=0.05
RT_FISCAL_EVENTS_ENABLED=1
```

Observações:
- `INTERNAL_AUTOMACAO_KEY` pode reutilizar o valor de `FISCAL_INTERNAL_KEY`.
- Em produção, use segredos reais e não versionar `.env`.

---

## 4) Aplicar migrações do banco

```bash
npm run migrate
```

Validação rápida:
- não deve haver erro de conexão;
- tabelas RT da migração 014 devem existir (`fiscal_profile`, `municipal_tax_rule`, `nf_emission_log`, `fiscal_event`).

---

## 5) Validar qualidade antes de subir

```bash
npm run check
npm test
```

Opcional (integração):

```bash
npm run test:integration
```

---

## 6) Subir a aplicação

## 6.1 Homologação/local (modo desenvolvimento)

```bash
npm run dev
```

## 6.2 Produção (build + start)

```bash
npm run build
npm start
```

Saída esperada no log:
- `[saas-core] running on port 3333` (ou porta definida).

---

## 7) Smoke test pós-subida

### 7.1 Health público

```bash
curl -s "http://localhost:3333/health"
```

### 7.2 OpenAPI público

```bash
curl -s "http://localhost:3333/v1/openapi.json"
```

### 7.3 Pré-emissão (governança)

```bash
curl -s -X POST "http://localhost:3333/internal/emission-governance/pre-emit-check" \
  -H "content-type: application/json" \
  -H "x-internal-key: <INTERNAL_AUTOMACAO_KEY>" \
  -d "{\"automacao_tenant_id\":\"<TENANT_ID>\",\"cnpj_emissor\":\"<CNPJ_14_DIGITOS>\"}"
```

---

## 8) Subida com n8n (orquestração recomendada)

Para fluxo único antes do Focus, usar:
- `workflows/snippets/wave1-rt-focus-chain-gate.js`

No n8n, configurar:
- `SAAS_CORE_BASE_URL`
- `INTERNAL_AUTOMACAO_KEY` (ou `FISCAL_INTERNAL_KEY`)

Condição IF recomendada:
- `governance_ok === true && rt_fiscal_ok === true && focus_payload_preview_ok === true`

Referência:
- `docs/internal/N8N_INTEGRACAO_WAVE1.md`

---

## 9) Troubleshooting rápido

### 401 unauthorized
- chave interna/token admin incorreto no header.

### 503 rt_schema_unavailable
- migração 014 não aplicada no banco alvo.

### 400 validation_failed
- payload não atende schema (`validation_issues` indica o campo/código).

### API sobe mas fluxo não avança no n8n
- revisar variáveis `SAAS_CORE_BASE_URL`, chave interna e IF do workflow.

---

## 10) Operação mínima pós-go-live

- Monitorar `/internal/admin/health` com `x-platform-admin-token`.
- Acompanhar:
  - `/internal/admin/rt-fiscal/nf-emission-log`
  - `/internal/admin/rt-fiscal/fiscal-events`
- Tratar eventos OPEN com ACK/RESOLVED pelo endpoint admin.

---

## 11) Contatos de operação (preencher pelo cliente)

- Responsável TI:
- Responsável integração n8n:
- Responsável fiscal:
- Canal de incidente:

