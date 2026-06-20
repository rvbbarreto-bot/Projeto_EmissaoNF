# Runbook — piloto assistido com modo estrito (PRD-02)

## Pré-requisitos

- Migração **012** aplicada no Postgres do ambiente.
- API com `INTERNAL_AUTOMACAO_KEY` (ou `FISCAL_INTERNAL_KEY`) e `DATABASE_URL` corretos.
- n8n com snippet Wave 1 e nó **IF** `governance_ok` antes do Focus (`docs/internal/N8N_INTEGRACAO_WAVE1.md`).

## Ativação por escritório (ordem recomendada)

1. **Checklist fiscal** — responsável fiscal (ou contador parceiro) valida itens da versão ativa; registo via `POST /internal/emission-governance/checklist-completion` (ou UI futura que chame o mesmo).
2. **Aceite de termos** — versão acordada; `POST .../accept-terms` com identificação de quem aceitou.
3. **Ligar strict** — `UPDATE automacao.tenants SET strict_emission_enabled = true WHERE id = '<automacao_tenant_id>'` apenas após sign-off interno (comitê / PO).
4. **Smoke** — `pre-emit-check` com `ok: true` para o CNPJ emissor real usado no fluxo.

## Quando o gate bloquear

| Código / situação | Ação operacional |
|-------------------|------------------|
| `CHECKLIST_INCOMPLETE` | Completar checklist na versão vigente ou corrigir respostas inválidas. |
| `CHECKLIST_ANSWERS_INVALID` | Reabrir itens com `ok: false` ou em falta; regravar conclusão. |
| `TERMS_NOT_ACCEPTED` | Executar passo 2 acima com versão correta. |
| `TENANT_NOT_FOUND` | Validar `automacao_tenant_id` no n8n vs base. |

## Rollback

- Desligar strict: `strict_emission_enabled = false` (apenas com registo de motivo em ticket/ata).
- n8n: restaurar ligação direta ao Focus conforme runbook técnico.

## Referências

- `docs/governance/DECISAO_MODO_ESTRITO.md`
- `docs/internal/ACEITE_TERMOS_VERSAO_EVIDENCIA.md`
- `docs/internal/API_WAVE1_GOVERNANCE.md`
