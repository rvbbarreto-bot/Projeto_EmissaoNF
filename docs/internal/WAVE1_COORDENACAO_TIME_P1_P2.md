# Coordenação de time — Wave 1 (P1 produto, P1 qualidade, P2 radar)

**Papel deste documento:** alinhar entregas **P1** e **P2** com donos, critérios de pronto e barra de testes. O **P0 go-live** continua em paralelo (migração, envs, n8n).

**Gestão ativa (time, war room, priorização):** ver **`docs/internal/GESTAO_TIME_WAR_ROOM_PRIORIZACAO.md`** — composição de papéis, ritmo de checkpoints, ordem P0→P1 e foco numa frente até staging verde.

---

## 1. Barra de qualidade (todos os trilhos)

| Regra | Detalhe |
|--------|---------|
| Testes unitários | `npm run test` (Vitest) sem falhas; novas funções puras com testes dedicados. |
| Cobertura | `npm run test:coverage` — thresholds em `vitest.config.ts` (linhas/statements/ funções ≥ 91%, branches ≥ 83% no conjunto medido). |
| Integração Postgres | `npm run test:integration` com `DATABASE_URL` apontando a base onde a migração **012** já foi aplicada; caso contrário os testes de governança fazem **skip** automático. |
| Definição de pronto (DoD) | PR aprovado + CI verde + doc ou artefacto listado na secção do trilho atualizado. |

---

## 2. Trilho A — P1 Produto / governança / jurídico

| Entrega | Dono | Artefacto | DoD |
|---------|------|-----------|-----|
| **PRD-01** Versão de termos + evidência de aceite | PO + Jurídico | `docs/internal/ACEITE_TERMOS_VERSAO_EVIDENCIA.md` | Versão canónica alinhada a `docs/legal/TERMOS_PRODUTO_V0-INTERNO.md`; quem pode aceitar; como preencher `terms_of_service_*` na API. |
| **PRD-02** Runbook piloto estrito | PO + CS + Fiscal | `docs/operations/RUNBOOK_PILOTO_WAVE1_STRICT.md` | Fluxo checklist → termos → gate; bloqueios e escalação. |
| **PRD-03** FAQ escritório | CS + PO | `docs/operations/FAQ_ESCRITORIO_WAVE1.md` | Perguntas frequentes para pilotos; linguagem não técnica. |
| **PRD-03b** Guia cliente (entrega formal) | PO + CS | `docs/clientes/WAVE1_GUIA_PILOTO.md` | Resumo não técnico para partilha com escritório piloto. |

**Dependência com engenharia:** nenhuma para redigir os docs; validação com engenharia em revisão de 30 minutos nos endpoints `/internal/emission-governance/*`.

---

## 3. Trilho B — P1 Qualidade / confiança técnica

| Entrega | Dono | Artefacto | DoD |
|---------|------|-----------|-----|
| **QA-01** Integração API + Postgres | Eng | `tests/emission-governance-wave1.integration.test.ts` | Com 012 aplicado: strict off → OK; strict on → bloqueio checklist → termos → OK. |
| **QA-01b** CI Postgres (governança) | Eng | `.github/workflows/ci.yml` job `integration-governance` | `npm run ci:db:governance` + `npm run test:integration:governance` em cada PR (schema via `scripts/governance-integration-init.sql`). |
| **QA-02** Matriz regressão n8n | QA + Eng | `docs/qa/MATRIZ_REGRESSAO_N8N_WAVE1.md` | Casos strict on/off, CNPJ válido de formato, mensagem de bloqueio. |

---

## 4. Trilho C — P2 Próximas waves (radar)

| ID | Dono | Entrega | Estado |
|----|------|---------|--------|
| **RD-01** Default strict em novos pilotos assistidos | Eng | `default-strict-for-new-pilot.ts`, `infrastructure/automacao-tenant-insert.ts`, seed com `SEED_COMMERCIAL_PILOT_ASSISTED=1`, mock `POST /v1/tenants/provision/mock` com corpo `{ "commercial_pilot_assisted": true }` | Inserção real em seed; resposta mock documenta `strict_emission_enabled_default`; use case SQL único partilhado até existir provisionamento v1 completo. |
| **RD-02** Assinatura eletrônica / CRM termos | PO + Jurídico | `docs/internal/RD02_ASSINATURA_ELETRONICA_ROADMAP.md` | Hipóteses e pré-requisitos; sem implementação obrigatória na Wave 1. |
| **RD-03** Motor fiscal / matriz municípios | PO + Fiscal | `docs/internal/P2_RADAR_MOTOR_FISCAL.md` | Âmbito Wave 2; explícito que não é coberto pelo modo estrito. |

---

## 5. War room, riscos e bateria pós-implementação

Ver **`docs/internal/WAR_ROOM_E_ACOMPANHAMENTO_WAVE1.md`**: critérios para abrir war room, acompanhamento D0/D+1, mitigação dos riscos (chave, rede, strict) e **bateria obrigatória de testes** após envs + n8n.

## 6. Cerimónia sugerida (30 min / semana até go-live)

1. Demo staging: `pre-emit-check` + n8n IF.  
2. Lista de bloqueios (ops, jurídico, dados).  
3. Decisão: promover tenant piloto a `strict_emission_enabled = true` ou não.

---

## 7. Mensagem ao time

Cada responsável entrega o seu artefacto na pasta indicada e abre PR pequeno; **não** misturar runbook jurídico com refactor de motor fiscal. Subir criticidade de testes: **toda alteração em `src/` que introduza ramo novo** deve vir com teste unitário ou extensão do teste de integração quando tocar em Postgres.
