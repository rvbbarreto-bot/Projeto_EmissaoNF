# Produto em desenvolvimento ativo — Ciclo 1 (RETOMADA)

**Estado:** **EM EXECUÇÃO — retomada pelo time** (abril/2026).  
**Comité:** Ciclo 1 **100% liberado** para desenvolvimento e entrega do produto piloto (Wave 1); ver **`ALINHAMENTO_COMITE_CICLO1_ENTREGA.md`** e estados actualizados em **`docs/project/PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv`**.  
**Cliente:** aprovou **entrega total** do produto no âmbito do piloto — prioridade PO + gestão: **`PO_PRIORIDADE_POS_APROVACAO_CLIENTE.md`** (OPS-02 → OPS-03 → OPS-05, QA-02, B.2, C.2).  
**Mensagem de gestão:** o código e a API já suportam o gate; **prioridade absoluta** é fechar **C1-01 → C1-03** em staging (envs + n8n), depois **OPS-05** (T1–T5, N1–N3). Sem microgestão: donos abaixo, checkpoints curtos, entrega visível.

**Documentos de apoio:** `GESTAO_TIME_WAR_ROOM_PRIORIZACAO.md` · `ALINHAMENTO_COMITE_CICLO1_ENTREGA.md` · `WAR_ROOM_E_ACOMPANHAMENTO_WAVE1.md` · `EXECUCAO.md` §0, §10–12 · `API_WAVE1_GOVERNANCE.md`

---

## 0) Atribuição ao time — retomar já (ownership por área)

| Área | Ação imediata (próximas 48h) | Dono |
|------|------------------------------|------|
| **Tech lead** | Garantir que ninguém abre frente B/G até C1-03 verde; desbloquear PRs do gate em ≤48h | *nome no Dia 0* |
| **API + Postgres** | Staging com chaves + `VERIFY_*`; correr **`npm run verify:pre-emit`** e colar output no canal (evidência C1-01) | *nome* |
| **n8n** | Variáveis + snippet + IF; prova de execução sem 401/rede | *nome* |
| **QA** | Correr matriz T1–T5 e N1–N3 quando C1-02 existir; marcar checklist §6 | *nome* |
| **PO** | Escolher tenant de demo staging + decisão “quando” C1-06 | *nome* |
| **DevOps** | Conectividade n8n → URL da API (DNS/firewall) | *nome* |

**Dia 0 (30 min):** só preencher **Dono** na coluna e correr **uma** prova: `verify:pre-emit` ou equivalente Postman.

---

## 1) Time — papéis (referência)

| Papel | Responsabilidade |
|-------|------------------|
| Tech lead | Ordem técnica, merge, corta escopo |
| Dono API/Postgres | Env, migrações, endpoints internos |
| Dono n8n | Snippet Wave1, IF, rollback |
| PO / piloto | Strict, sign-off, comunicação escritório |
| QA | Baterias e evidência |
| DevOps | Segredos, rede, CI |

---

## 2) War room (Ciclo 1)

| Momento | Formato | Conteúdo |
|---------|---------|-----------|
| **Seg / Qua / Sex** | 15 min | Feito · Bloqueio + dono + até quando · Próximo |
| **Crise** | 45 min | Só se gatilho em `WAR_ROOM_E_ACOMPANHAMENTO_WAVE1.md` §3 |

**Decisões:** uma linha `Decisão | Dono | Data` no PR ou thread.

---

## 3) Priorização (sem mudança)

1. OPS-01 → OPS-02 → OPS-03 → OPS-05. O resto **espera** até staging gate verde.

---

## 4) Entregas C1 — estado e “feito”

| ID | Entrega | Ferramenta / evidência | Estado |
|----|---------|------------------------|--------|
| **C1-01** | `pre-emit-check` 200 + `ok: true` (strict off) | `npm run verify:pre-emit` (output JSON + correlation id) ou Postman | **Em curso** |
| **C1-02** | n8n → API OK | Execução manual n8n + screenshot ou log | Pendente |
| **C1-03** | IF + Focus só no ramo true | Export nó / descrição ramo false | Pendente |
| **C1-04** | T1–T5 | Tabela ✅ no canal ou ficheiro | Pendente |
| **C1-05** | N1–N3 | Idem | Pendente |
| **C1-06** | strict + checklist + termos (opcional ciclo) | UPDATE + novo verify | Pendente |

### Mão no código — verificação C1-01

Com API a correr e `.env` (ou export) com chave e tenant reais de **staging**:

```bash
npm run verify:pre-emit
```

Requer: `INTERNAL_AUTOMACAO_KEY` ou `FISCAL_INTERNAL_KEY`, `VERIFY_AUTOMACAO_TENANT_ID`, e `SAAS_CORE_BASE_URL` ou `PRE_EMIT_BASE_URL` (ver `.env.example`).

**Feito C1-01:** comando termina com exit code **0** e registo no canal com `correlation_id`.

### C1-02 e C1-03 — n8n (mão no workflow)

1. Seguir **`docs/internal/N8N_INTEGRACAO_WAVE1.md`** (variáveis `SAAS_CORE_BASE_URL` + chave interna; snippet `workflows/snippets/wave1-governance-gate.js`).
2. **C1-02 feito:** uma execução manual em staging com HTTP 200 no gate (ver `governance_pre_emit` no output do Code) e **sem** 401 por chave.
3. **C1-03 feito:** nó **IF** `{{ $json.governance_ok === true }}` — ramo **true** único que liga a **Emitir NF Focus**; ramo **false** com tratamento de `mensagem_saida`.

---

## 5) Sinais de progresso

- **Valor:** demo 10 min staging (strict off / on bloqueado / on liberado).  
- **Risco:** 48h sem falha chave/URL após C1-02.  
- **Previsibilidade:** quarta-feira — “C1-03 pronto para PO?” sim/não.

---

## 6) Checklist (o time marca)

- [ ] Donos §0 preenchidos  
- [ ] C1-01 feito (evidência `verify:pre-emit` ou Postman)  
- [ ] C1-02 feito  
- [ ] C1-03 feito  
- [ ] C1-04 feito  
- [ ] C1-05 feito  
- [ ] (Opcional) C1-06 feito  
- [ ] “Staging pronto para próximo passo” — linha de decisão registada  

---

*Força, time — o produto avança com C1-01 no chão; o resto é disciplina de uma frente.*
