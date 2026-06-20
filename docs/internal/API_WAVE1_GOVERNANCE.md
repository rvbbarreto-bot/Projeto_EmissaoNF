# APIs internas — governança Wave 1 (emissão NFS-e)

Base URL: mesma da API Node (ex.: `http://localhost:3333`).

## Autenticação

| Rota prefixo | Header | Variável de ambiente |
|--------------|--------|----------------------|
| `/internal/emission-governance/*` | `x-internal-key` | `INTERNAL_AUTOMACAO_KEY` ou, se vazio, `FISCAL_INTERNAL_KEY` |
| `/internal/admin/*` | `x-platform-admin-token` | `PLATFORM_ADMIN_TOKEN` |

Sempre enviar `x-correlation-id: <uuid>` (rastreio F.1).

---

## 1. Pré-checagem antes de enviar ao Focus

`POST /internal/emission-governance/pre-emit-check`

```json
{
  "automacao_tenant_id": "<id em automacao.tenants>",
  "cnpj_emissor": "12345678000199"
}
```

- Se `strict_emission_enabled = false` no tenant → `"ok": true`, `"skipped_reason": "strict_off"`.
- Se `true` → exige linha em `tenant_fiscal_checklist_completion` para a **versão** mais recente do template + todos os itens `required` com `ok: true` + termos aceitos no tenant.

---

## 2. Registrar conclusão do checklist

`POST /internal/emission-governance/checklist-completion`

```json
{
  "automacao_tenant_id": "...",
  "cnpj_emissor": "12345678000199",
  "checklist_version": "v1-2026-04-23",
  "completed_by_label": "Maria Contadora — CRC 123456",
  "completed_by_role": "contador_parceiro",
  "signature_note": "Homologação piloto 23/04/2026",
  "answers": {
    "regime_prestador": { "ok": true, "note": "Simples" },
    "municipio_incidencia": { "ok": true },
    "codigo_servico": { "ok": true },
    "aliquota_iss": { "ok": true },
    "retencao_iss": { "ok": true },
    "tomador": { "ok": true },
    "credenciais_focus": { "ok": true },
    "limites_produto": { "ok": true }
  }
}
```

Itens obrigatórios: ver `docs/governance/checklist-template-v1.json`.

---

## 3. Aceite de termos (placeholder V0)

`POST /internal/emission-governance/accept-terms`

```json
{
  "automacao_tenant_id": "...",
  "terms_version": "TOS-SAAS-2026-04-23-INT",
  "accepted_by_label": "admin@escritorio.com"
}
```

Atualiza `automacao.tenants` (`terms_of_service_*`).

---

## 4. Admin mínimo

Ver tabela em `EXECUCAO.md` §10.

---

## Ordem sugerida no n8n (piloto estrito)

1. `accept-terms` (uma vez por tenant / versão).
2. `checklist-completion` (por CNPJ emissor / versão).
3. `pre-emit-check` → se `ok: false`, **não** chamar Focus (vale para qualquer `strict`, incl. `TENANT_NOT_FOUND` / CNPJ inválido).
4. Emitir NF.

**C1-02 / C1-03 (time):** passo a passo com variáveis, nó Code e IF — `docs/internal/N8N_INTEGRACAO_WAVE1.md`. Snippet versionado: `workflows/snippets/wave1-governance-gate.js`.

**Glossário códigos (C.2):** `docs/support/FISCAL_GOVERNANCE_CODES_GLOSSARY_V1.md`.
