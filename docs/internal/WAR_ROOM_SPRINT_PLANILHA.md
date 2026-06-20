# War room — sprint “planilha” (honestidade + entregas)

## Mensagem de gestão de projeto

**“Zerar” a planilha `PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv` de uma só vez é inviável:** cobre **vários trimestres** (Épicos A–I), pagamentos (G.2–G.3), matriz fiscal completa (B.*), DR (I.1), LGPD operacional (F.4), etc.

Este sprint **não substitui** o roadmap do `docs/PLANO_DESENVOLVIMENTO_SAAS.md`; **desbloqueia** linhas com **código + docs mínimos** e deixa **OPS / comercial / jurídico** explicitamente como trabalho restante onde não há produto sem negócio.

## O que este sprint entregou (código + testes)

| ID planilha | Entrega técnica |
|-------------|-----------------|
| **B.1** | Migração `013_fiscal_parameter_matrix_stub.sql` — tabela `automacao.fiscal_parameter_matrix_row`. |
| **B.3** | `resolveParameterMatrix()` — classificação 0 / 1 / >1 com códigos `MATRIX_*` + testes. |
| **E.1** | `POST /internal/admin/automacao-tenants` — provisionamento **real** mínimo (operador Exeq + `PLATFORM_ADMIN_TOKEN`). |
| **E.5** | `GET /v1/openapi.json` + `buildOpenApiDocument()` + testes. |
| **F.2** | `GET /internal/admin/metrics` — uptime, RSS, ping DB. |
| **C.1** | `GET /internal/admin/fiscal-audit-log` — leitura da tabela V11A (se existir). |
| **F.3** | Doc mínimo `docs/operations/RUNBOOK_BACKUP_RESTORE_F3_MIN.md` (runbook backup/restore). |
| **F.4** | Doc mínimo `docs/legal/LGPD_PROCESSO_MINIMO_F4.md` (checklist interno). |
| **I.1** | Doc mínimo `docs/operations/DR_PLANO_MINIMO_I1.md`. |
| **I.2** | Doc mínimo `docs/sales/I2_SLA_FOCUS_CHECKLIST.md`. |
| **G.2 / G.3** | Doc `docs/sales/G2_G3_ROADMAP.md` (sem gateway de pagamento neste sprint). |
| **H.2** | Stub `docs/support/FOCUS_ERROR_KB_STUB.md`. |

## O que continua **fora** de código (não “zerado”)

- **OPS-01 … OPS-05**, **QA-02 execução**, **COORD-02 workshop** — operação e equipa.
- **B.2, B.4, B.5, C.2, D.*, E.4 completo, G.* implementação**, **H.1 completo**, **I.1 execução DR** — próximos sprints.

## Próximo war room (30 min)

1. Revisar CSV actualizado em `docs/project/PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv` (coluna `Status_Dev_Ops`).  
2. Priorizar **uma** linha “Nao iniciado” da Wave 2 para o próximo sprint (sugestão: **B.2** import CSV ou **E.4** CI cross-tenant).  
3. Confirmar **migração 013** aplicada nos ambientes que já têm `automacao`.
