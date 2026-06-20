# Glossário mínimo — códigos de governança e matriz fiscal (V1)

**Audiência:** suporte, PO, escritório piloto, consultor fiscal.  
**Objetivo (C.2):** leitura humana consistente com logs e respostas da API interna.

---

## 1) Pré-emissão (`pre-emit-check`) — `blocked_codes`

| Código | Significado | Ação típica |
|--------|-------------|-------------|
| `INVALID_CNPJ` | CPF/CNPJ do emissor inválido (dígitos). | Corrigir cadastro do emissor no fluxo. |
| `TENANT_NOT_FOUND` | `automacao_tenant_id` inexistente. | Verificar tenant e ambiente (staging vs prod). |
| `CHECKLIST_INCOMPLETE` | Modo estrito: sem conclusão de checklist na versão ativa. | Concluir checklist (API ou processo interno). |
| `CHECKLIST_ANSWERS_INVALID` | Checklist gravado mas itens obrigatórios em falta. | Reabrir checklist e marcar itens obrigatórios. |
| `TERMS_NOT_ACCEPTED` | Modo estrito: termos não aceites no tenant. | Registar aceite (`accept-terms`) versão correta. |

---

## 2) Matriz fiscal (motor B.3) — `codes`

| Código | Significado | Ação típica |
|--------|-------------|-------------|
| `MATRIX_ZERO_MATCHES` | Nenhuma linha da matriz para chave + vigência. | Incluir linha na matriz (versão correta) ou ajustar competência. |
| `MATRIX_AMBIGUOUS` | Mais de uma linha válida (conflito). | Corrigir dados ou vigências na matriz; reimportar com B.2. |

---

## 3) Eventos de log frequentes (API)

| `event_code` | Quando |
|--------------|--------|
| `PRE_EMIT_GATE_OK` | Gate liberado (`ok: true`). |
| `PRE_EMIT_GATE_BLOCKED` | Gate bloqueado (`ok: false`). |
| `PRE_EMIT_GATE_SCHEMA_ERROR` | Postgres sem schema `automacao` esperado. |
| `CHECKLIST_COMPLETION_RECORDED` | Checklist gravado com sucesso. |
| `TERMS_ACCEPTED` | Aceite de termos registado. |
| `ADMIN_HEALTH_OK` / `ADMIN_HEALTH_FAIL` | Saúde interna + DB. |
| `FISCAL_MATRIX_CSV_APPLIED` | Importação matriz fiscal via CSV concluída (admin). |
| `FISCAL_MATRIX_CSV_APPLY_ERROR` | Falha ao aplicar CSV (ver mensagem e rollback). |
| `RT_FISCAL_RESOLVE_VALIDATION_FAILED` | Corpo inválido no resolve RT (`400`). |
| `RT_FISCAL_RESOLVE_BLOCKED` | Resolve RT `ok: false` (bloqueio de negócio). |
| `RT_FISCAL_RESOLVE_OK` | Resolve RT `ok: true`. |
| `RT_FISCAL_FOCUS_PAYLOAD_PREVIEW_OK` | Preview do JSON Focus v1 gerado com sucesso. |
| `RT_FISCAL_FOCUS_PAYLOAD_PREVIEW_VALIDATION_FAILED` | Corpo inválido no `focus-payload-preview` (`400`). |
| `RT_ADMIN_LIST_FISCAL_EVENTS` | Listagem `automacao.fiscal_event` (admin). |
| `RT_ADMIN_FISCAL_EVENT_STATUS` | Atualização de status ACK / RESOLVED (admin). |

---

## 4) RT determinístico — `POST /internal/rt-fiscal/resolve`

### 4.1 Validação estrutural (`400`, `blocked_codes: ["RT_VALIDATION_FAILED"]`)

| Código (`validation_issues[].code`) | Significado | Ação típica |
|-------------------------------------|-------------|-------------|
| `RT_INVALID_TENANT_UUID` | `automacao_tenant_id` não é UUID. | Corrigir id do tenant no fluxo. |
| `RT_INVALID_CNPJ` | CNPJ sem 14 dígitos após remover máscara. | Corrigir emissor no item n8n. |
| `RT_INVALID_COMPETENCIA_FORMAT` | Competência não está em YYYY-MM-DD. | Normalizar data. |
| `RT_INVALID_COMPETENCIA_DATE` | Data inexistente (ex.: 30/02). | Corrigir competência. |
| `RT_INVALID_IBGE` | Município IBGE com 6 ou 7 dígitos esperados. | Corrigir código IBGE. |
| `RT_INVALID_CODIGO_SERVICO` | Código de serviço vazio. | Preencher serviço. |
| `RT_CODIGO_SERVICO_TOO_LONG` | Acima de 64 caracteres. | Encurtar / normalizar. |
| `RT_REQUIRED_FIELD` | Campo obrigatório ausente. | Completar payload. |
| `RT_SCHEMA_VIOLATION` | Outra violação do schema. | Ver `validation_issues`. |

### 4.2 Bloqueio de negócio (`200` com `ok: false`)

| Código | Significado | Ação típica |
|--------|-------------|-------------|
| `FISCAL_PROFILE_NOT_FOUND` | Sem `fiscal_profile` APROVADO para tenant+CNPJ. | Admin RT: criar/aprovar perfil. |
| `MATRIX_ZERO_MATCHES` | Sem regra municipal ativa para chave + vigência. | Admin RT: catálogo `municipal_tax_rule`. |
| `MATRIX_AMBIGUOUS` | Mais de uma regra válida. | Corrigir catálogo (vigências únicas). |
| `RT_ALIQUOTA_EXCEEDS_CAP` | Alíquota acima do teto (`RT_FISCAL_MAX_ISS_ALIQUOTA`, default 5%). | Ajustar regra ou env (até 30%). |
| `FISCAL_PROFILE_NOT_APPROVED` | Perfil não APROVADO (defesa em profundidade). | Fluxo de aprovação. |
| `RULE_ROW_MISMATCH` / `INVALID_ALIQUOTA` | Inconsistência interna / alíquota inválida. | Suporte engenharia. |

### 4.3 `automacao.fiscal_event` (alertas)

| `tipo_evento` | Quando |
|---------------|--------|
| `RT_RESOLVE_BLOCKED` | Inserido em bloqueios de negócio do resolve (severidade MEDIUM ou HIGH). Desligar: `RT_FISCAL_EVENTS_ENABLED=0`. |

---

## 5) Erros HTTP comuns (integração)

| HTTP | Corpo / causa | Ação |
|------|----------------|------|
| 401 | `unauthorized` — chave interna errada. | Alinhar `x-internal-key` / `x-platform-admin-token` com variáveis na API. |
| 503 | `governance_internal_disabled` / `automacao_unavailable` / `fiscal_audit_log_unavailable` | Configurar chaves ou aplicar migrações. |

---

*Versão V1 — revisão conjunta PO + fiscal. Evolução: ligar a H.2 (base erros Focus) quando existir.*
