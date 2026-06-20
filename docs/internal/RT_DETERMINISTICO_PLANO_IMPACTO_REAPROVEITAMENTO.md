# RT — Parametrização fiscal determinística: impacto, reaproveitamento e plano de execução

**Status:** diretriz **aprovada pelo cliente** — desenvolvimento **autorizado** sem nova aprovação de escopo MVP.  
**Gestão:** este documento é a referência operacional do time (prioridades, etapas, donos sugeridos).

**Decisão:** não construir **motor fiscal interpretativo**; construir sistema **determinístico** com regras **pré-aprovadas** (perfil por CNPJ + catálogo municipal com vigência + resolvedor + auditoria).

---

## 1) Impacto sobre o que já existe

| Área existente | Impacto | Ação |
|----------------|---------|------|
| **`fiscal_parameter_matrix_row` + CSV B.2** | Sobreposição conceitual com `municipal_tax_rule` do RT | **Reaproveitar** lógica de import/preview onde fizer sentido; **migrar** dados ou manter matriz legado até cutover — catálogo RT vira fonte oficial MVP (mig. **014**). |
| **`resolve-parameter-matrix.ts` (B.3)** | Núcleo já é **determinístico** (0/1/N) | **Reutilizar sem alterar** — wrapper `resolveDeterministicFiscalRule` mapeia linhas do catálogo RT → `FiscalMatrixRow`. |
| **`SafeFiscalEngine` / `/internal/fiscal/calculate-safe`** | RT **exclui** motor completo no MVP | **Não usar** no fluxo quente de emissão determinística; manter código para **fase futura** ou relatórios; documentar `fiscal_engine_enabled` desligado para tenants só RT. |
| **Governança Wave 1** (`pre-emit-check`, checklist, termos) | Complementar, não conflitante | **Manter** — gate humano + RT gate técnico; ordem sugerida: governança SaaS → resolvedor determinístico → Focus. |
| **`fiscal_audit_log` (006)** | Sobreposição parcial com `nf_emission_log` | **Coexistir**: audit log motor/eventos; **nf_emission_log** = uma linha **por tentativa de emissão** com payload e `regra_id` (RT §4.3). |
| **Admin interno** | Ponto natural para aprovação catálogo/perfil | **Estender** rotas (perfil, regra, publicação) com mesmo padrão `PLATFORM_ADMIN_TOKEN`. |
| **Check de alíquota no BD (mig. 014)** | RT menciona faixa 0–5% na Fase 2 (validador) | Limite **0–30%** no Postgres como **guarda física** genérica; faixa **0–5%** do RT fica no **Validator Engine** se o contador confirmar que aplica a todos os municípios atendidos. |
| **n8n / snippet Wave1** | Orquestrador externo | **Encaixar** chamada ao resolvedor (HTTP interno ou Code que consulta API) **após** `pre-emit-check` quando existir endpoint estável. |
| **Docs anteriores** (`ARQUITETURA_SOLUCAO_PARAM_FISCAL_REFORMA_PO.md`, motor RTC) | Reforma continua válida para **leiaute** Focus | Atualizar nota: **IBS/CBS** entram no **Payload Builder** conforme NT, **sem** cálculo interpretativo no core — valores vindos de **tabelas aprovadas** ou fixos NT em fase inicial. |

**Risco mitigado:** não apagar `fiscal-engine`; **isolar** por feature flag e rota de produto.

---

## 2) Reaproveitamento explícito (mapa técnico)

| Componente RT | Reuso direto |
|-----------------|--------------|
| FiscalRuleResolver (0/1/N + vigência) | `resolveParameterMatrix` + `inVigencia` |
| Catálogo municipal | Nova tabela `automacao.municipal_tax_rule` + import CSV (estender parser B.2 ou pipeline paralelo) |
| Perfil CNPJ | Nova tabela `automacao.fiscal_profile` |
| Validator Engine Fase 2 | Zod/handlers — padrão igual `createChargeUseCase` |
| Payload Builder | Novo módulo fino + contrato Focus versionado |
| Auditoria | `nf_emission_log` + `structured-log` + `fiscal_event` |
| RBAC | Evoluir roles JWT / portal em **fases**; MVP admin interno |

---

## 3) Plano de execução (prioridades, etapas, responsabilidades)

### Fase 0 — Já iniciada (merge imediato)

| Entrega | Dono sugerido | Evidência |
|---------|----------------|-----------|
| Migração **014** — `fiscal_profile`, `municipal_tax_rule`, `nf_emission_log`, `fiscal_event` | Eng + DBA | SQL aplicável idempotente |
| Módulo **`rt-fiscal-deterministic`** — `resolveDeterministicFiscalRule` reutilizando B.3 | Eng | Testes unitários verdes |
| Este documento | Gestor dev | PR / commit |

### Fase 1 — Dados e API interna (P0, 1–2 sprints curtos)

1. Repositório Postgres: CRUD perfil (rascunho → validação → aprovado) com trilha `versao`.  
2. CRUD / import catálogo `municipal_tax_rule` com `status` ATIVO/INATIVO e `catalog_version`.  
3. **Endpoint interno** `POST /internal/rt-fiscal/resolve` (ou sob governança) — entrada/saída conforme RT §5.2 + erros estruturados.  
4. Escrita em **`nf_emission_log`** no fluxo de emissão (quando existir orquestrador).  
**Donos:** Eng API; **Revisão regras:** contador (processo); **Segurança:** mesmas chaves internas.

### Fase 2 — Validator Engine (P0/P1)

- Validações estruturais e fiscais bloqueantes (RT §6).  
- Tabela CNAE×serviço simples se necessário.  
**Dono:** Eng + especificação fiscal assinada pelo contador.

### Fase 3 — Alertas (P1)

- `fiscal_event` + jobs de deteção (RT §7).  
**Dono:** Eng + observabilidade.

### Fase 4 — Payload Builder + Focus (P0 crítico para valor)

- Mapeamento determinístico regra → JSON Focus; homologação.  
**Dono:** Eng + n8n + teste com Focus homologação.

### Transversal

- **PO:** critérios de aceite RT §11 em checklist de sprint.  
- **QA:** matriz de casos (sem regra, ambígua, fora vigência, perfil não aprovado).  
- **Gestor:** corte de escopo — **nenhuma** “interpretação de legislação” em código sem aprovação escrita.

---

## 4) Critérios de aceite (rastreio RT §11)

Checklist por release:

- [ ] Emissão bloqueada sem regra válida ou perfil não APROVADO  
- [ ] Regra correta por vigência (testes automatizados + caso contador)  
- [ ] Log completo por nota (`nf_emission_log`)  
- [ ] Histórico de versão de perfil/regra consultável  
- [ ] (Fase 3) Alertas gerados conforme política  
- [ ] Aprovação obrigatória antes de produção (workflow estado máquina)

---

## 5) Comunicação ao time (uma frase)

**Reaproveitamos** matriz/resolver/import/governança/admin; **congelamos** o uso do **motor interpretativo** no caminho de emissão MVP; **entregamos** tabelas RT + resolvedor determinístico + logs **primeiro**, depois validator, payload Focus e alertas.

---

*Documento vivo — atualizar após cada fase. Referência RT: texto aprovado na reunião cliente (incorporado por gestão).*
