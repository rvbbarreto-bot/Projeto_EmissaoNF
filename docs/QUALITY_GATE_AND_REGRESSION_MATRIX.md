# P1.10 — Quality gate e matriz requisito × teste

## Quality gate de Pull Request (checklist mínimo)

- `npm run check` sem erros.
- `npm run build` sem erros.
- `npm run test:unit` verde.
- `npm run test:coverage` verde **sem** relaxar thresholds sem justificativa no PR.
- `npm run test:integration` verde (quando `DATABASE_URL` disponível no CI).
- Suíte dedicada **regressão fiscal crítica** incluída em `npm run test:integration` (ver `package.json`).
- Secret scan (`gitleaks`) verde no CI.
- Migrations: segunda execução `npm run migrate` deve registrar `SKIP`, sem drift de checksum.
- OpenAPI (`/v1/openapi.json`) coerente com mudanças de status HTTP/payload.
- Documentação: atualizar `docs/FISCAL_CRITICAL_REGRESSION.md` quando cenários mudarem.

### Cobertura

Limites atuais são definidos em `vitest.config.ts`.  
**Regra:** não reduzir thresholds globais sem texto explícito no PR explicando migração de código para camadas excluídas ou aumento de superfície não testável automatizada.

### Testes manuais

Somente aceitos com **registro completo** (ID, passos, massa, resultado, evidência). Caso contrário, tratar como **dívida** aberta no PR.

---

## Matriz requisito × teste (P1.7.1 fiscal crítico)

Arquivo dedicado alvo: `tests/regression/fiscal-critical-regression.integration.test.ts`  
Comando: `npx vitest run tests/regression/fiscal-critical-regression.integration.test.ts`


| #   | Requisito / cenário   | Risco                          | Teste                                                         | Arquivo                                              | Tipo            | Comando             | Roda CI               | Criticidade |
| --- | --------------------- | ------------------------------ | ------------------------------------------------------------- | ---------------------------------------------------- | --------------- | ------------------- | --------------------- | ----------- |
| 1   | Criação NF válida     | emissão indevida               | HTTP POST `/v1/invoices` + assert estado inicial              | fiscal-critical-regression                           | integração      | vitest run arquivo  | sim (integration job) | Crítico     |
| 2   | Validate só técnico   | pula gates humanos             | POST `/validate` não altera para emitido/autorizado           | idem                                                 | integração      | idem                | sim                   | Crítico     |
| 3   | Confirm cliente       | confundir com aprovação fiscal | POST `/confirm` + auditoria                                   | idem                                                 | integração      | idem                | sim                   | Crítico     |
| 4   | Submit revisão fiscal | emissão direta                 | POST `/submit-fiscal-review` estado intermediário             | idem                                                 | integração      | idem                | sim                   | Crítico     |
| 5   | Aprovação fiscal RBAC | bypass fiscal                  | POST `/fiscal-approve` com e sem role                         | idem                                                 | integração      | idem                | sim                   | Crítico     |
| 6   | Bloqueio checklist    | emitir sem governança          | POST `/send` sem checklist → erro seguro                      | idem                                                 | integração      | idem                | sim                   | Crítico     |
| 7   | Bloqueio termos       | emitir sem compliance          | POST `/send` sem termos → erro seguro                         | idem                                                 | integração      | idem                | sim                   | Crítico     |
| 8   | Tenant suspenso       | vazamento operacional          | fluxo `/v1/invoices/`* com tenant não active → 403            | idem                                                 | integração      | idem                | sim                   | Crítico     |
| 9   | Focus produção        | mock silencioso                | variáveis produção + gateway (teste dedicado boot/gateway)    | focus-gateway-production / fiscal regression         | unit+integração | test:unit + arquivo | sim                   | Crítico     |
| 10  | Mock marcado          | ambiguidade real/simulado      | `emission_simulated` ou equivalente                           | fiscal-critical-regression                           | integração      | idem                | sim                   | Alto        |
| 11  | Auditoria eventos     | falta rastreabilidade          | consultas `nf_lifecycle_audit` / logs estruturados            | fiscal-critical-regression                           | integração      | idem                | sim                   | Alto        |
| 12  | Isolamento tenant     | vazamento dados                | NF tenant A invisível para token tenant B                     | fiscal-critical-regression                           | integração      | idem                | sim                   | Crítico     |
| 13  | Rate limit fiscal     | abuso API                      | sequência N requests `/invoices/*` → 429 sem corrupção estado | fiscal-critical-regression ou rate-limit integration | integração      | vitest              | sim                   | Médio       |
| 14  | Idempotência          | duplicidade emissão/aprovação  | repetir POST com mesmas chaves / estados                      | fiscal-critical-regression                           | integração      | idem                | sim                   | Alto        |
| 15  | Transições inválidas  | estado inconsistente           | saltos de estado proibidos → 409/422                          | fiscal-critical-regression                           | integração      | idem                | sim                   | Alto        |


---

## Evidência esperada por merge

- Log CI da job `integration-*` com execução da suíte fiscal.
- Trecho de saída `vitest` mostrando arquivo dedicado **passed**.
- Sem regressão em `secret-scan`.