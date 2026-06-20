# Roteiro de testes de aceite — entrega ao cliente (passo a passo)

**Projeto:** automacao-cobranca-saas-core  
**Objetivo:** validar em staging os fluxos críticos antes de produção.  
**Público:** TI cliente, integração, operação e fiscal.

---

## 1) Pré-requisitos

- API já publicada em staging (URL base).
- Banco com migrações aplicadas (incluindo RT: mig. 014).
- Chaves internas configuradas no ambiente:
  - `INTERNAL_AUTOMACAO_KEY` (ou fallback `FISCAL_INTERNAL_KEY`)
  - `PLATFORM_ADMIN_TOKEN`
- Ferramenta de chamada HTTP (Postman, Insomnia ou curl).

Definir variáveis para os testes:

- `BASE_URL` (ex.: `https://staging-api.suaempresa.com`)
- `INTERNAL_KEY`
- `ADMIN_TOKEN`
- `TENANT_ID` (UUID em `automacao.tenants`)
- `CNPJ_EMISSOR` (14 dígitos)
- `CORRELATION_ID` (UUID para rastreio)

---

## 2) Critérios de aceite (resumo executivo)

1. Gate de governança responde corretamente (libera ou bloqueia).
2. Resolve RT retorna regra determinística com rastreabilidade.
3. Preview do payload Focus gera JSON v1 + `nt_readiness`.
4. Bloqueios geram evidência em `nf_emission_log` e `fiscal_event`.
5. Operador consegue listar e tratar eventos (OPEN -> ACK -> RESOLVED).

---

## 3) Passo a passo dos testes

## 3.1 Health da API

```bash
curl -s "$BASE_URL/health"
```

Esperado:
- HTTP 200
- JSON com `status: "ok"`.

---

## 3.2 Governança — pré-emissão

```bash
curl -s -X POST "$BASE_URL/internal/emission-governance/pre-emit-check" \
  -H "content-type: application/json" \
  -H "x-internal-key: $INTERNAL_KEY" \
  -H "x-correlation-id: $CORRELATION_ID" \
  -d "{\"automacao_tenant_id\":\"$TENANT_ID\",\"cnpj_emissor\":\"$CNPJ_EMISSOR\"}"
```

Esperado:
- HTTP 200.
- `ok: true` quando o tenant está apto.
- ou `ok: false` com `blocked_codes` quando checklist/termos pendentes.

Registrar evidência (print + payload da resposta).

---

## 3.3 Resolve RT determinístico

```bash
curl -s -X POST "$BASE_URL/internal/rt-fiscal/resolve" \
  -H "content-type: application/json" \
  -H "x-internal-key: $INTERNAL_KEY" \
  -H "x-correlation-id: $CORRELATION_ID" \
  -d "{
    \"automacao_tenant_id\":\"$TENANT_ID\",
    \"cnpj\":\"$CNPJ_EMISSOR\",
    \"competencia\":\"2026-04-01\",
    \"municipio_codigo_ibge\":\"3550308\",
    \"codigo_servico\":\"01.01\"
  }"
```

Esperado:
- HTTP 200.
- Se sucesso: `ok: true` + `aliquota`, `regra_id`, `regra_versao`, `fiscal_profile_id`.
- Se bloqueio: `ok: false` + `blocked_codes`.

Critério:
- Regras e vigência retornam de forma consistente para o mesmo cenário.

---

## 3.4 Preview do payload Focus (sem envio ao provedor)

Use os dados da resposta do passo 3.3 (`rt_resolve` de sucesso):

```bash
curl -s -X POST "$BASE_URL/internal/rt-fiscal/focus-payload-preview" \
  -H "content-type: application/json" \
  -H "x-internal-key: $INTERNAL_KEY" \
  -H "x-correlation-id: $CORRELATION_ID" \
  -d "{
    \"automacao_tenant_id\":\"$TENANT_ID\",
    \"cnpj_emitente\":\"$CNPJ_EMISSOR\",
    \"competencia\":\"2026-04-01\",
    \"municipio_codigo_ibge\":\"3550308\",
    \"codigo_servico\":\"01.01\",
    \"valor_servico\":1000,
    \"rt_resolve\":{
      \"ok\":true,
      \"aliquota\":0.02,
      \"retencao\":false,
      \"regra_id\":\"<regra_id_do_passo_3_3>\",
      \"regra_versao\":1,
      \"catalog_version\":\"default\",
      \"fiscal_profile_id\":\"<fiscal_profile_id_do_passo_3_3>\"
    }
  }"
```

Esperado:
- HTTP 200.
- `focus_payload.schema = "exeq.focus_br_nfse.v1"`.
- `nt_readiness.schema = "exeq.nt_readiness.v0"`.

Critério:
- Payload calcula `valor_iss` corretamente (`valor_servico * aliquota`).

---

## 3.5 Auditoria operacional — logs RT

### 3.5.1 Listar `nf_emission_log`

```bash
curl -s "$BASE_URL/internal/admin/rt-fiscal/nf-emission-log?tenant_id=$TENANT_ID&limit=20" \
  -H "x-platform-admin-token: $ADMIN_TOKEN"
```

Esperado:
- HTTP 200.
- Registros recentes do resolve RT com `status`.

### 3.5.2 Listar `fiscal_event`

```bash
curl -s "$BASE_URL/internal/admin/rt-fiscal/fiscal-events?tenant_id=$TENANT_ID&status=OPEN&limit=20" \
  -H "x-platform-admin-token: $ADMIN_TOKEN"
```

Esperado:
- HTTP 200.
- Eventos OPEN quando houve bloqueios.

### 3.5.3 Dar ACK em evento

```bash
curl -s -X PATCH "$BASE_URL/internal/admin/rt-fiscal/fiscal-events/<EVENT_ID>" \
  -H "content-type: application/json" \
  -H "x-platform-admin-token: $ADMIN_TOKEN" \
  -d "{\"automacao_tenant_id\":\"$TENANT_ID\",\"status\":\"ACK\"}"
```

Esperado:
- HTTP 200.
- Evento atualizado para `ACK`.

---

## 3.6 Teste de cadeia n8n (fim a fim interno)

No workflow, usar o snippet:
- `workflows/snippets/wave1-rt-focus-chain-gate.js`

Condição IF recomendada:
- `governance_ok === true && rt_fiscal_ok === true && focus_payload_preview_ok === true`

Esperado:
- Cenário apto segue para emissão.
- Cenário bloqueado desvia com `mensagem_saida`.

---

## 4) Checklist de aceite final (cliente)

- [ ] Governança funcionando (libera/bloqueia corretamente).
- [ ] Resolve RT com rastreabilidade por regra/perfil.
- [ ] Preview Focus v1 gerado com `nt_readiness`.
- [ ] Evidência disponível em `nf_emission_log`.
- [ ] Eventos operacionais (`fiscal_event`) tratáveis via admin.
- [ ] Cadeia n8n única validada em staging.

---

## 5) Evidências a entregar ao comitê/cliente

- Export JSON dos requests/responses dos passos 3.2, 3.3 e 3.4.
- Prints de listagem de logs/eventos (3.5).
- Print do IF e execução no n8n (3.6).
- Lista de pendências NT do `nt_readiness` para o plano de homologação Focus.
