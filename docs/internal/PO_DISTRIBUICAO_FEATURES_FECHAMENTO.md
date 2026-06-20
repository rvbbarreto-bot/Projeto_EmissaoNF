# PO — Distribuição de features (fechamento MVP RT + orquestração)

**Status:** plano validado — time com **autonomia** e alocação **senior** por frente.  
**Objetivo:** fechar caminho **governança → resolve RT → (Payload Builder) → Focus** com qualidade e rastreio.

---

## 1) Entregas já consolidadas (não reabrir sem bug)

| Feature | Evidência |
|---------|-----------|
| Governança Wave 1 | `/internal/emission-governance/*`, testes integração |
| Resolve RT + log | `POST /internal/rt-fiscal/resolve`, `nf_emission_log` |
| Validação Fase 2 (Zod) | `validate-rt-resolve-request.ts`, `RT_VALIDATION_FAILED` |
| Teto alíquota | `RT_FISCAL_MAX_ISS_ALIQUOTA`, `RT_ALIQUOTA_EXCEEDS_CAP` |
| Admin RT (perfil, regra, log) | `/internal/admin/rt-fiscal/*` |
| Evento em bloqueio | `fiscal_event` + `RT_FISCAL_EVENTS_ENABLED` |
| n8n pós-governança | `workflows/snippets/rt-fiscal-resolve-gate.js` |
| Payload Builder v1 (preview) | `POST /internal/rt-fiscal/focus-payload-preview`, `build-focus-payload-v1.ts` |
| F1b lacunas NT (readiness) | `nt_readiness` na resposta do preview + `docs/internal/F1B_FOCUS_NT_GAPS_V1.md` |
| F4 admin `fiscal_event` | `GET/PATCH /internal/admin/rt-fiscal/fiscal-events` |

---

## 2) Features em curso / próximas (distribuição senior)

| # | Feature | Dono sugerido (senior) | Critério de pronto |
|---|---------|-------------------------|---------------------|
| F1 | **Payload Builder** (JSON Focus versionado a partir da saída RT + NT) | Senior backend + n8n | Contrato JSON versionado + 1 caso homologação Focus (staging) |
| F2 | **Cadeia n8n única documentada** (2 Code nodes + IFs + correlação) | Senior integração | Runbook atualizado; smoke em staging |
| F3 | **CNAE × serviço** (se fiscal fechar lista) | Senior backend + DBA | Migração + bloqueio com código estável + teste |
| F4 | **Listagem / ack `fiscal_event`** (admin ou portal interno) | Senior backend | GET + PATCH status ACK (mig. 014 já tem colunas) |
| F5 | **QA matriz regressão RT** | QA + senior revisão | Planilha de casos executada no piloto |

**PO:** manter **uma** prioridade visível (F1 normalmente P0 para “valor fechado”).  
**Fiscal:** nenhuma regra nova sem texto assinado (evitar interpretação em código).

---

## 2.1) Sprint atual — distribuição de demandas (PO → time)

| Demanda | Responsável | Entrega esperada | Dependência |
|---------|-------------|------------------|-------------|
| **F1a** Payload Builder v1 (contrato + preview API) | Senior backend | `POST /internal/rt-fiscal/focus-payload-preview` + testes | Feito |
| **F1b** Homologação Focus (staging) | Integração + fiscal | Usar `nt_readiness` + checklist `F1B_FOCUS_NT_GAPS_V1.md`; ajustar payload por versão após retorno Focus | **Em curso** (base técnica entregue) |
| **F2** Runbook n8n (3 nós: governança → resolve → preview) | Senior integração | Doc curto + snippet cadeia única + smoke test | Feito |
| **F4** Admin `fiscal_event` list + ack | Senior backend | `GET/PATCH` admin + testes | Feito (operador tria OPEN→ACK→RESOLVED) |
| **F5** Matriz QA piloto | QA | Execução + registo de evidências | Staging disponível |

**Regra:** cada demanda **um PR**; não misturar F1b (homologação) com código até haver retorno objetivo do Focus.

---

## 3) Ritmo e qualidade

- PRs pequenos; **feature flags / env** para risco (`RT_FISCAL_*`, `RT_FISCAL_EVENTS_ENABLED`).
- **Definition of Done:** teste automatizado ou evidência manual registrada + glossário (`docs/support/FISCAL_GOVERNANCE_CODES_GLOSSARY_V1.md`) quando houver código novo público para suporte.

---

*Documento operacional — atualizar ao fechar cada feature.*
