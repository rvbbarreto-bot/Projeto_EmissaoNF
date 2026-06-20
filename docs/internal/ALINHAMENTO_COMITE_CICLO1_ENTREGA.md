# Alinhamento — Comité Ciclo 1 + PO + consultores sénior (entrega)

**Decisão (abril/2026):** o comité **aprovou o desenvolvimento integral do Ciclo 1** no sentido de **desbloquear orçamento e prioridade** até entrega do produto piloto (Wave 1 operacional + governança + admin interno mínimo).

**Cliente:** aprovou a **entrega total do produto** no âmbito do piloto — ver priorização operacional e sequência OPS/QA/B.2/C.2 em **`PO_PRIORIDADE_POS_APROVACAO_CLIENTE.md`**.

**Papel do gerente de desenvolvimento:** manter **uma frente de entrega** até staging verde (OPS-01→03→05), alinhar critérios de aceite com a **PO** (strict, tenant demo, sign-off checklist) e com **consultores sénior** (fiscal/contabilidade) nas linhas A.* e PRD, sem diluir o time em B/G até o gate estar estável.

**Fonte única de linhas:** `docs/project/PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv` — este ficheiro explica **como “zerar”** a planilha sem ambiguidade.

---

## 1) O que significa “zerar” a planilha

Cada linha do CSV deve terminar num destes estados no campo `Status_Dev_Ops`:

| Estado | Significado |
|--------|-------------|
| **Feito** | Aceite verificável (staging ou doc assinado, conforme critério da linha). |
| **Feito dev — pendente validação OPS/QA/PO** | Código e testes no repositório OK; falta só execução em ambiente, token, ou sign-off humano. |
| **Pendente** | Ainda há trabalho técnico ou decisão em aberto. |
| **Backlog pós-C1** | Explicitamente fora do fecho do Ciclo 1 (Wave ≥2); não conta para “produto piloto Wave1”. |

**Regra:** não marcar **Feito** em OPS/n8n/QA sem evidência em **staging** (logs, matriz T1–T5, N1–N3). O comité liberou **desenvolvimento**; a **validação** continua obrigatória.

---

## 2) Checkpoint conjunto (PO + consultores + tech lead) — 45 min

1. **PO:** tenant de demo staging + data alvo para **OPS-04** (strict on) só após OPS-05 verde em strict off / fluxo bloqueio.  
2. **Consultor sénior fiscal:** confirma leitura do checklist v1 e do `RUNBOOK_PILOTO_WAVE1_STRICT.md` (sem alterar escopo técnico na sprint).  
3. **Tech lead:** confirma que **nenhuma** linha P0 Wave1 fica sem dono no CSV após workshop **COORD-02**.  
4. **Gestão:** registar uma linha `Decisão | Data | Dono` no PR da sprint ou no canal fixo.

---

## 3) Linhas P0 Wave1 — quem fecha o quê (após comité)

| ID | Fecha principal | Evidência mínima |
|----|------------------|------------------|
| OPS-01 | DevOps + Eng API | `npm run verify:pre-emit` exit 0 em staging + correlation id |
| OPS-02 | Eng n8n + DevOps | Variáveis n8n; HTTP 200 do gate a partir do worker |
| OPS-03 | Eng n8n | IF `governance_ok === true` só para Focus; ramo false com mensagem |
| OPS-04 | PO + BD | `UPDATE` strict com sign-off escrito |
| OPS-05 | QA + Eng | Matriz T1–T5 + N1–N3 assinada (`WAR_ROOM_E_ACOMPANHAMENTO_WAVE1.md`) |
| QA-02 | QA | `MATRIZ_REGRESSAO_N8N_WAVE1.md` executada em staging |

---

## 4) Linhas já adiantadas em código (para não renegociar escopo)

- **A.1, QA-01, QA-01b, F.1, RD-01, PRD-01/02/03/03b, COORD-01:** consolidado no repo e CI.  
- **E.2 / F.2 / C.1 (núcleo):** rotas internas `health`, `tenants`, `suspend`, `metrics`, `fiscal-audit-log` + `POST /internal/admin/automacao-tenants` — ver `EXECUCAO.md` §10.  
- **Gate n8n:** `workflows/snippets/wave1-governance-gate.js` + `docs/internal/N8N_INTEGRACAO_WAVE1.md`.

---

## 5) Próximo incremento técnico (sinal verde cliente + comité)

1. **OPS-02 → OPS-03 → OPS-05** e **QA-02** (staging) — ver **`PO_PRIORIDADE_POS_APROVACAO_CLIENTE.md`**.  
2. **C.2** glossário canónico: `docs/support/FISCAL_GOVERNANCE_CODES_GLOSSARY_V1.md` (revisão CS + fiscal).  
3. **B.2** matriz: `POST /internal/admin/fiscal-matrix/csv-preview` e `csv-apply` — `docs/internal/API_MATRIZ_FISCAL_CSV_B2.md` (homologação fiscal antes de `apply` em prod).

---

*Documento vivo: atualizar após workshop COORD-02 e após OPS-05 assinado.*
