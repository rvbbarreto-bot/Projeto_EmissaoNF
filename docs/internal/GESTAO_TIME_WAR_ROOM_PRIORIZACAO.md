# Gestão de desenvolvimento — time, war room e priorização ativa

**Papel:** gerência de desenvolvimento com autonomia tática.  
**Premissas:** time sénior, baixa microgestão, clareza > processo pesado, cobrança **leve e visível** (checkpoints objetivos, não horas preenchidas).

**RETOMADA (abril/2026):** desenvolvimento ativo — o time deve seguir **`docs/internal/PRODUTO_DEV_ATIVO_CICLO1.md`** (atribuição §0, `npm run verify:pre-emit`, checklist §6).

**Comité (abr/2026):** Ciclo 1 **integralmente liberado** para desenvolvimento e entrega piloto; alinhamento PO + consultores sénior e regra de fecho da planilha em **`ALINHAMENTO_COMITE_CICLO1_ENTREGA.md`** + **`docs/project/PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv`**. **Cliente** aprovou entrega total do piloto — sequência OPS/QA e B.2/C.2: **`PO_PRIORIDADE_POS_APROVACAO_CLIENTE.md`**. **RT determinístico** (sem motor interpretativo no MVP emissão): **`RT_DETERMINISTICO_PLANO_IMPACTO_REAPROVEITAMENTO.md`**.

---

## 1) Time e war room

### Composição (papéis — podem ser a mesma pessoa em equipas pequenas)

| Papel | Responsabilidade | Entrega típica |
|-------|------------------|----------------|
| **Tech lead / desbloqueio** | Ordem técnica, revisão de PR, decisão “corta ou refaz” | PRs mergeáveis em ≤48h úteis |
| **Dono API + Postgres** | Env, migrações, endpoints internos, alinhamento com n8n | Staging verde: `pre-emit-check` + admin |
| **Dono n8n / orquestração** | Snippet Wave1, IF, variáveis, rollback documentado | Fluxo staging com ramos true/false |
| **Dono produto / piloto (PO ou delegado)** | Ordem do `strict`, comunicação ao escritório, sign-off checklist/termos | Lista de tenants e datas de decisão |
| **QA / evidência** | Bateria T1–T5 + N1–N3, registo mínimo (screenshot ou log + correlation id) | Artefacto “staging OK” por sprint |
| **DevOps / plataforma (fracção)** | Chaves, rede API↔n8n, CI; sem dono isto atrasa tudo | OPS-01/02 verificados |

**Regra:** cada linha crítica da planilha tem **um nome** (não “o time”). Dúvida de prioridade → Tech lead decide em 15 min ou escala ao PO só se for trade-off de produto.

### Modelo de war room

| Elemento | Definição |
|----------|-----------|
| **Gatilho** | Ver `docs/internal/WAR_ROOM_E_ACOMPANHAMENTO_WAVE1.md` — abrir sessão só quando o gatilho se cumpre; evitar war room “de rotina”. |
| **Ritmo fora de crise** | **Checkpoint 15 min**, 3x/semana (ex.: seg/qua/sex), assíncrono se possível: thread com 5 bullets (feito / bloqueio / próximo). |
| **Registo de decisões** | Uma linha no canal ou no topo do PR: *Decisão: X porque Y; dono: Z; data.* Não exigir ata formal. |
| **Burocracia** | Zero novos templates obrigatórios; reutilizar `PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv` + `EXECUCAO.md` como fonte. |

**Cobrança leve e visível:** no checkpoint só três perguntas: (1) O que está **bloqueado**? (2) Quem **desbloqueia** até quando? (3) O que entra **amanhã**?

---

## 2) Priorização ativa — o que atacar **agora**

### Crítico (faz o produto “respirar” em piloto — sem isto há bloqueio real)

| # | Item | Porquê primeiro |
|---|------|-------------------|
| **P0** | **OPS-01 + OPS-02** — chaves internas na API e no n8n + `SAAS_CORE_BASE_URL` testável da rede do n8n | Sem isto o gate não corre no fluxo real; todo o resto é teatro. |
| **P0** | **OPS-03** — snippet + IF antes do Focus em **staging** | É o desbloqueio de valor: emissão com governo sem regressão opaca. |
| **P0** | **OPS-05** — bateria T1–T5 + N1–N3 com **sign-off** mínimo | Reduz retrabalho e “surpresa” em prod assistida. |

### Importante em seguida (logo após P0 — ainda Wave 1)

| # | Item | Porquê |
|---|------|--------|
| **P1** | **OPS-04** — `strict_emission_enabled = true` só com processo (checklist + termos + decisão PO) | Risco reputacional / fiscal se inverter a ordem. |
| **P1** | **COORD-02** — uma passagem **60 min** na planilha: dono + data nas linhas ainda “Pendente” | Evita fendas entre eng, ops e PO. |

### Pode esperar (sem bloquear o próximo avanço tangível)

| Item | Motivo |
|------|--------|
| **B.2, B.4, B.5** (import matriz, retenção, congruência n8n completa) | Já existe **B.1/B.3** em núcleo; evoluir matriz **depois** do piloto com gate estável. |
| **C.1** PDF/HTML completo | Já há listagem admin de auditoria como passo intermédio; export bonito não desbloqueia primeiro piloto. |
| **G.2/G.3** pagamentos | Roadmap documentado; sem piloto governado, pagamento não acelera risco fiscal. |
| **E.1** self-service portal vs admin interno | Admin interno já cria `automacao.tenants`; self-service é **próxima** onda após provar operação. |

**Ordem escolhida em uma frase:** *primeiro fazemos o **caminho feliz e o rollback** do gate em staging (ops + n8n + testes), só depois **esticamos** strict e features de roadmap.*

---

## 3) Foco de execução — o que **destrava** o próximo avanço

**Uma frente principal até verde:** *Staging = n8n → API `pre-emit-check` → IF → Focus (ou bloqueio) com evidência.*

- **Evitar:** abrir B.2 + C.1 PDF + G.2 em paralelo nesta fase — dilui atenção e atrasa o gatilho operacional.
- **Permitido em paralelo (baixo custo):** um PR pequeno de hardening (log, mensagem de erro, teste de integração) **se** não roubar o dono n8n da OPS-03.

**Destravador concreto do “próximo avanço real”:** primeiro escritório em **staging** com `strict` on, checklist + termos preenchidos, **uma** emissão de ponta a ponta com correlation id registado — isso valida produto + operação.

---

## 4) Sinais de progresso (rápidos, sem métricas pesadas)

| Sinal | O que significa “avançou” |
|-------|---------------------------|
| **Risco** | `pre-emit-check` 200 em staging com chave real; **zero** incidente “chave errada / URL errada” durante 48h após fix. |
| **Retrabalho** | Menos de **2** idas e voltas no mesmo workflow n8n por causa de payload; rollback usado **0** vezes por erro de gate (só por decisão). |
| **Previsibilidade** | Checkpoints às terças: **sim/não** — “staging piloto pronto para PO ver demo?” |

**Definição de “ciclo avançou” (sprint curto):** PO consegue **demo de 10 min** ao comité: strict off passa; strict on bloqueia; strict on completo libera — **sem** intervenção de eng no momento da demo.

---

## 5) Tom e conduta do gerente

- **Confiança:** o time sénior recebe objetivo e critério de pronto; não lista de tarefas hora a hora.  
- **Decisões claras:** prioridade acima é **norma** até revogação explícita no checkpoint.  
- **Comunicação direta:** bloqueios com **nome** e **prazo**; sem “vamos alinhar” sem dono.  
- **Ritmo:** acelerar com controlo = **menos frentes**, mais **staging verde**; war room só quando o doc de gatilho mandar.

**Obstáculos:** o gerente tira **acesso**, **prioridade** e **ambiguidade** — não substitui o eng que implementa.

---

## Ligações úteis

- Planilha: `docs/project/PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv`  
- War room técnico / testes: `docs/internal/WAR_ROOM_E_ACOMPANHAMENTO_WAVE1.md`  
- Sprint “planilha” (contexto de código): `docs/internal/WAR_ROOM_SPRINT_PLANILHA.md`  
- **Ciclo 1 — execução imediata (entregas C1-xx, checklist):** `docs/internal/PRODUTO_DEV_ATIVO_CICLO1.md`  
- Execução: `EXECUCAO.md`

---

*Documento vivo: ajustar datas e nomes no checkpoint; revisar após primeiro piloto strict em staging.*
