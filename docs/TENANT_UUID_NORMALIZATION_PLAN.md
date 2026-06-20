# P1.9 — Plano técnico de normalização tenant legado (TEXT) → UUID

## Premissa

O modelo atual **coexiste** com:

- **Catálogo público SaaS** (`public.tenants.id UUID`) usado em billing/webhooks via sessão `app.tenant_id`.
- **Catálogo legado automação** (`automacao.tenants.id` textual/slug) usado por portal/NF legado.
- **Camadas TEXT** em portal e NF legada (`portal.*`, `automacao.notas_fiscais.tenant_id`, `automacao.fiscal_audit_log.tenant_id`, etc.).
- **Camadas UUID** nas estruturas novas de ciclo fiscal (`automacao.nf_issue`, RT determinístico, policies RLS).

**Esta fase não autoriza migração destrutiva.** Objetivo: **dependências mapeadas**, estratégia gradual e gates de rollout.

---

## Matriz obrigatória de dependências

Legenda colunas finais:

- **Migrar agora:** apenas passos não destrutivos (índice, coluna paralela nullable, tabela de mapeamento, testes, middleware).
- **Card futuro:** migração de dados / ALTER TYPE / deprecação.


| #   | schema    | tabela              | coluna tenant atual | tipo atual | tipo desejado         | origem do tenant   | impacto API               | impacto n8n      | impacto portal | impacto NF            | impacto cobrança    | impacto auditoria | risco migração | estratégia recomendada                                                              | Migrar agora       | Card futuro | rollback previsto        |
| --- | --------- | ------------------- | ------------------- | ---------- | --------------------- | ------------------ | ------------------------- | ---------------- | -------------- | --------------------- | ------------------- | ----------------- | -------------- | ----------------------------------------------------------------------------------- | ------------------ | ----------- | ------------------------ |
| 1   | public    | tenants             | id                  | UUID       | UUID                  | catálogo SaaS      | tenant resolution `/v1/*` | baixo se só UUID | link billing   | referência NF pública | webhook/charges RLS | logs admin        | baixo          | manter                                                                              | sim (docs/testes)  | não         | N/A                      |
| 2   | public    | charges             | tenant_id           | UUID       | UUID                  | `public.tenants`   | `/v1/billing/*`           | webhooks billing | indireto       | —                     | alto                | —                 | médio          | manter RLS                                                                          | sim                | não         | N/A                      |
| 3   | public    | webhook_inbox       | tenant_id           | UUID       | UUID                  | `public.tenants`   | `/v1/inbox/webhooks`      | n8n inbound      | —              | —                     | médio               | —                 | médio          | manter RLS                                                                          | sim                | não         | N/A                      |
| 4   | public    | billing_tenant_link | automacao_tenant_id | TEXT       | UUID (+TEXT compat)   | vínculo escritório | portal lista cobrança     | pode usar texto  | alto           | NF portal             | médio               | —                 | alto           | **Opção B** map + **Opção A** coluna `automacao_tenant_uuid` nullable               | sim (colunas/map)  | sim         | dropar colunas paralelas |
| 5   | automacao | tenants             | id                  | TEXT       | UUID canônico externo | seed legado        | portal middleware         | alto             | alto           | NF legado             | médio               | médio             | **crítico**    | **Opção B**: `tenant_legacy_slug` ↔ `public.tenant_uuid`; manter TEXT até transição | sim (map)          | sim         | remover map              |
| 6   | automacao | notas_fiscais       | tenant_id           | TEXT       | UUID                  | automacao legado   | leitura portal NF         | possível         | alto           | alto                  | baixo               | médio             | alto           | **Opção A**: `tenant_uuid` paralelo + backfill                                      | sim (nullable col) | sim         | DROP coluna paralela     |
| 7   | automacao | fiscal_audit_log    | tenant_id           | TEXT       | UUID                  | serviços fiscais   | baixo direto              | possível         | médio          | alto                  | —                   | alto              | alto           | **Opção A/B** + compat view                                                         | sim (map)          | sim         | revert backfill          |
| 8   | automacao | nf_issue            | tenant_id           | UUID       | UUID                  | ciclo novo         | `/v1/invoices/*` interno  | futuro           | médio          | alto                  | —                   | alto              | baixo          | consolidar como referência                                                          | sim                | não         | N/A                      |
| 9   | portal    | cliente             | tenant_id           | TEXT       | UUID                  | portal             | `/v1/portal/*`            | —                | alto           | médio                 | —                   | médio             | alto           | **Opção A** paralelo + dual-read                                                    | sim (nullable)     | sim         | drop paralelo            |
| 10  | portal    | membership          | tenant_id           | TEXT       | UUID                  | portal login       | JWT `tid` texto           | —                | alto           | médio                 | —                   | médio             | alto           | **Opção B** map estável + JWT migração gradual                                      | sim (map)          | sim         | revert JWT claim         |


*(Linhas adicionais: replicar para demais tabelas `automacao.*` com TEXT — mesmo padrão: paralelo + map + view.)*

---

## Respostas à análise de dependências (obrigatória)

1. **n8n ↔ normalização UUID:** **Sim.** Webhooks e HTTP Request frequentemente enviam `x-tenant-id` como slug/texto do automação; mudança abrupta quebra integração sem camada de compatibilidade.
2. **Portal ↔ normalização:** **Sim.** Login e entidades usam `tenant_id` TEXT em `portal.*`.
3. **APIs públicas ↔ normalização:** **Sim.** Resolução aceita slug/UUID em fluxos distintos (`public.tenants` vs `automacao.tenants`).
4. **RLS ↔ normalização:** **Sim.** Policies usam `app.tenant_id::uuid`; TEXT não participa do mesmo mecanismo — exige casting/backfill ou colunas paralelas.
5. **notas_fiscais ↔ normalização:** **Sim.** Histórico legado em TEXT amarra relatórios e joins portal.
6. **nf_issue ↔ normalização:** **Parcial.** Já UUID — papel de **âncora** do modelo novo; integrações legadas precisam **map** para relacionar TEXT→UUID.
7. **Auditoria fiscal ↔ normalização:** **Sim.** Trilhas TEXT vs UUID dificultam correlacionamento único sem map canônico.
8. **Regressão fiscal ↔ massa de dados:** **Sim.** Testes integração dependem de tenants seed + flags governance (`strict_emission_enabled`) + checklist/terms — massa deve ser isolada e repetível.
9. **Rate limit ↔ testes:** **Sim.** Limites por IP/tenant exigem reset entre casos ou `RATE_LIMIT_ENABLED=false` em testes não dedicados; suíte fiscal deve fixar env explícito.
10. **OpenAPI ↔ consumidores externos:** **Sim.** n8n/portal precisam tratar `403/409/422/429` de forma idempotente nos retries.

---

## Estratégia recomendada (fases)

### Fase 0 — Congelamento e compatibilidade (agora)

- Introduzir `**tenant_canonical_map`** (Opção B) ou colunas `**tenant_uuid` nullable** (Opção A) **sem** remover TEXT.
- Middleware passa a resolver sempre **UUID canônico interno** quando possível, mantendo slug/texto como entrada externa.

### Fase 1 — Backfill seguro

- Job administrativo idempotente preenchendo `tenant_uuid` onde há correspondência 1:1 comprovada.
- Métricas de órfãos e relatório para decisão Exeq.

### Fase 2 — Dual-write / Dual-read

- Escrita em UUID + TEXT durante transição.
- Testes de regressão fiscal + cross-tenant obrigatórios em cada deploy.

### Fase 3 — Deprecação TEXT

- Somente com aceite formal, janela de migração, rollback ensaiado.

---

## Esforço estimado (ordem de grandeza)


| Fase   | Esforço            | Risco   |
| ------ | ------------------ | ------- |
| Fase 0 | 2–5 días eng       | baixo   |
| Fase 1 | 3–7 días eng + DBA | médio   |
| Fase 2 | 1–2 sprints        | alto    |
| Fase 3 | caso a caso        | crítico |


---

## Decisão do que implementar nesta entrega (P1.9)

**Somente planejamento + artefatos não destrutivos.**  
Qualquer `ALTER COLUMN TYPE`, `DROP`, ou backfill massivo fica **condicionado** a card específico aprovado pela Exeq.

---

## Impacto RLS / OpenAPI / Workflows

- **RLS:** novas colunas UUID devem receber policies espelhadas antes de remover TEXT.
- **OpenAPI:** documentar que `x-tenant-id` aceita slug legado **durante transição** e que erros `403` podem refletir map incompleto.
- **n8n:** manter variáveis de ambiente estáveis; introduzir header opcional `x-tenant-uuid` apenas após Fase 2 acordada.