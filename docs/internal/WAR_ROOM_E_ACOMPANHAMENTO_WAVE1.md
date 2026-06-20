# War room e acompanhamento — Wave 1 (gate + n8n + strict)

**Função deste documento:** orientar o **acompanhamento de perto** do go-live operacional, **mitigar riscos** já identificados e definir a **bateria de testes** após a implementação (envs, n8n, `strict`).

---

## 1. Acompanhamento de perto (ritmo sugerido)

| Quando | Duração | Objetivo |
|--------|---------|-----------|
| **D-1** (antes de mexer em prod) | 15 min | Confirmar donos: API (env), n8n (workflow), BD (quem corre `UPDATE`), PO (ordem do strict). |
| **D0 manhã** | 30 min | Staging: snippet colado, IF `governance_ok`, variáveis n8n + `INTERNAL_AUTOMACAO_KEY` na API; um `pre-emit-check` manual (curl/Postman). |
| **D0 tarde** | 30 min | Primeiro tenant **staging** com `strict_emission_enabled = true` só após checklist + termos; validar ramo de bloqueio. |
| **D+1** | 15 min | Retrospectiva rápida: incidentes, logs, ajuste de mensagem ao cliente no ramo false do IF. |

**Cadência até estabilizar:** checkpoint diário de 15 min (ou Slack assíncrono com checklist “sim/não”) nos primeiros 3 dias úteis após staging.

---

## 2. Riscos e mitigação (porta a porta)

| Risco | Mitigação | Dono |
|-------|-----------|------|
| Chave interna errada / não propagada (401, 503) | Mesmo valor em API (`INTERNAL_AUTOMACAO_KEY` ou `FISCAL_INTERNAL_KEY`) e n8n; validar com um `POST /internal/emission-governance/pre-emit-check` antes de religar Focus. | Eng |
| API inacessível a partir do n8n (rede, DNS, URL) | `SAAS_CORE_BASE_URL` testável **de dentro** do container/rede do n8n (`curl` ou nó HTTP simples). | DevOps |
| `strict = true` antes de checklist/termos | Processo: PO/CS só autoriza `UPDATE` após evidências; runbook `docs/operations/RUNBOOK_PILOTO_WAVE1_STRICT.md`. | PO + BD |
| `automacao_tenant_id` errado no fluxo | Cruzar com `SELECT id, slug FROM automacao.tenants` antes do go-live por escritório. | Eng + CS |
| Regressão no Focus | Staging primeiro; rollback n8n = ligação direta ao Focus (ver `docs/internal/N8N_INTEGRACAO_WAVE1.md`). | Eng n8n |

---

## 3. Quando abrir **war room** (critério)

Abrir sessão **sincrona** (30–60 min, todos com câmera opcional mas **presentes**) se ocorrer **qualquer** um:

- Mais de **2 falhas consecutivas** no `pre-emit-check` ou no nó Code sem causa clara em 1 hora.
- **Bloqueio de emissão** em prod/staging com cliente à espera **e** causa ainda não classificada (chave vs strict vs rede).
- **Deploy** de API ou n8n no mesmo dia que mudança de `strict` (acoplamento de risco).

**Participantes mínimos:** Eng (API + n8n), alguém com acesso ao Postgres (read + eventual `UPDATE`), PO ou CS para decisão de strict e comunicação.

**Agenda típica (45 min):** (1) sintoma e correlation id → (2) reprodução em staging → (3) hipótese única → (4) ação e dono → (5) próximo checkpoint em X horas.

---

## 4. Nova bateria de testes **após** implementação (obrigatória)

Executar **na ordem** em **staging** antes de repetir em produção assistida.

### 4.1 API + Postgres (sem n8n)

| # | Caso | Como | Esperado |
|---|------|------|------------|
| T1 | Chave ausente | Remover temporariamente a env na réplica de teste ou chamar sem header | 503 `governance_internal_disabled` ou 401 conforme router |
| T2 | Chave errada | Header `x-internal-key` inválido | 401 |
| T3 | `pre-emit` strict off | Tenant com `strict_emission_enabled = false` | 200, `ok: true`, `skipped_reason` coerente |
| T4 | `pre-emit` strict on sem checklist | `strict = true`, sem linha em `tenant_fiscal_checklist_completion` | 200, `ok: false`, `CHECKLIST_INCOMPLETE` |
| T5 | Checklist + termos | `POST` checklist-completion válido + `accept-terms` | Depois `pre-emit` 200, `ok: true`, `strict: true` |

*(Referência de caminhos e body: `docs/internal/API_WAVE1_GOVERNANCE.md`.)*

### 4.2 n8n + API (ponta a ponta)

| # | Caso | Esperado |
|---|------|----------|
| N1 | Fluxo com strict off | Saída do Code com `governance_ok === true`; ramo true chega ao Focus (ou nó equivalente). |
| N2 | Fluxo strict on sem preencher governança | `governance_ok === false`; **não** chama Focus; mensagem ao operador/cliente conforme configurado. |
| N3 | Fluxo strict on completo | Após T5 na API, mesmo payload no fluxo → ramo true. |

*(Matriz alargada: `docs/qa/MATRIZ_REGRESSAO_N8N_WAVE1.md`.)*

### 4.3 Automatizado (CI / local)

- `npm run test` e `npm run test:coverage` (regressão unitária).
- Com Postgres de integração: `npm run ci:db:governance` + `npm run test:integration:governance` (quando aplicável).

### 4.4 Sign-off mínimo

- PO ou delegado: “staging N1–N3 OK”.
- Eng: “T1–T5 OK” + evidência (screenshot ou log com correlation id).
- Só então: `UPDATE ... strict_emission_enabled = true` no **primeiro** tenant piloto em produção assistida, com janela e rollback definidos.

---

## 5. Ligação a outros documentos

- Runbook piloto: `docs/operations/RUNBOOK_PILOTO_WAVE1_STRICT.md`
- n8n: `docs/internal/N8N_INTEGRACAO_WAVE1.md`
- Execução / envs: `EXECUCAO.md` §10 e §12
- Coordenação de trilhos: `docs/internal/WAVE1_COORDENACAO_TIME_P1_P2.md`
