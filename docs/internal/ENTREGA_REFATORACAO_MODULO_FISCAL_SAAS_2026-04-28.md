# Entrega - Refatoracao Modulo Fiscal SaaS

Data: 2026-04-28  
Referencia: `Especificacao_Tecnica_Baixo_Nivel_Modulo_Fiscal_SaaS.docx`

## 1) Escopo executado nesta entrega

- Reforco de idempotencia no ciclo de vida de NF com chave composta por `tenant_id + operation_type + idempotency_key`.
- Reforco de idempotencia de webhook quando o provedor nao envia `external_event_id` (deduplicacao por hash de payload).
- Ajuste da API interna de ciclo de NF para suportar `operation_type` por operacao (default `EMIT`).
- Atualizacao de tipagem de dominio para refletir operacao fiscal no `nf_issue`.

## 2) Mudancas tecnicas implementadas

### Banco de dados

Arquivo: `db/migrations/016_nf_idempotency_operation_and_webhook_hash.sql`

- `automacao.nf_issue`
  - adiciona coluna `operation_type` com check de valores permitidos;
  - substitui unicidade antiga para `uq_nf_issue_tenant_operation_idempotency`.
- `automacao.nf_issue_queue`
  - adiciona coluna `operation_type` com check de valores permitidos;
  - substitui unicidade antiga para `uq_nf_issue_queue_tenant_operation_idempotency`.
- `webhook_inbox`
  - adiciona coluna `payload_hash`;
  - cria indice unico parcial para dedup por `(tenant_id, source, payload_hash)` quando `external_event_id` for nulo.

### Backend

- `src/modules/nf-lifecycle/domain/nf-issue-types.ts`
  - adiciona `NfOperationType`;
  - inclui `operation_type` em `NfIssueRow`.
- `src/modules/nf-lifecycle/interfaces/http/nf-lifecycle-internal-router.ts`
  - endpoint de criacao de issue aceita `operation_type` (default `EMIT`).
- `src/modules/nf-lifecycle/infrastructure/nf-lifecycle-repository.ts`
  - upsert idempotente passa a usar `tenant_id + operation_type + idempotency_key`;
  - fila passa a registrar e consultar idempotencia considerando `operation_type`.
- `src/modules/inbox/infrastructure/webhook-inbox-repository.ts`
  - calcula `payload_hash` (`sha256`) de cada webhook;
  - usa deduplicacao por hash quando nao ha `external_event_id`.

## 3) Distribuicao por papeis (time multidisciplinar)

- **Engenharia de Software (Arquitetura):** consolidou estrategia de idempotencia por operacao e reduziu risco de duplicidade cross-fluxo (emissao, cancelamento, consulta).
- **Requisitos/PO:** alinhou comportamento com requisito de especificacao de idempotencia e processamento seguro de webhook.
- **Backend Dev:** implementou alteracoes de dominio, router, repositorio e persistencia.
- **DBA/DevOps:** entregou migration incremental e retrocompativel, pronta para rollout controlado por ambiente.
- **QA:** base para novos testes de regressao de idempotencia (matriz de casos abaixo).

## 4) Casos de teste recomendados (proxima bateria)

- Criar duas issues com mesma `idempotency_key` e `operation_type` igual -> segunda deve ser idempotente.
- Criar duas issues com mesma `idempotency_key` e `operation_type` diferente -> ambas devem existir.
- Receber webhook sem `external_event_id` duplicado (payload identico) -> apenas um registro deve ser inserido.
- Receber webhook sem `external_event_id` com payload diferente -> novo registro deve ser inserido.
- Validar processamento de fila para operacoes distintas da mesma issue sem conflito de chave.

## 5) Proximos incrementos de desenvolvimento (mudanca de escopo)

- Implementar adapter Focus NF-e dedicado (`issueInvoice`, `getInvoiceStatus`, `cancelInvoice`, `downloadXml`, `downloadPdf`) desacoplado do dominio.
- Expandir validacoes fiscais especificas por tipo documental (NFS-e x NF-e/NFC-e) com codigos da especificacao.
- Expor contrato `/api/v1/invoices` alinhado ao documento tecnico com transicoes e erros padronizados.
- Completar observabilidade operacional (metricas por status/codigo, alerta de duplicidade, tempos de autorizacao).

## 6) Incremento adicional executado (API v1 invoices + adapter Focus)

### Endpoints entregues

- `POST /v1/invoices`
  - cria solicitacao de emissao (issue) com idempotencia por `Idempotency-Key`.
- `POST /v1/invoices/{invoice_id}/validate`
  - executa validacao estrutural e prepara nota para envio (status `READY_TO_SEND` no contrato publico).
- `POST /v1/invoices/{invoice_id}/send`
  - enfileira emissao, chama gateway fiscal e persiste resultado do provedor.

### Testes de contrato entregues

- Arquivo: `tests/invoices/invoices-contract.integration.test.ts`
- Coberturas:
  - fluxo `create -> validate -> send` (caminho feliz);
  - idempotencia em `POST /v1/invoices` (replay com mesma chave);
  - cenario de bloqueio em `validate` (status `BLOCKED` com erros).
- Observacao: suite marca `skip` automaticamente quando `DATABASE_URL` nao esta disponivel no ambiente local/CI.

### OpenAPI atualizado

- Arquivo: `src/platform/http/openapi-document.ts`
- Inclusoes:
  - `POST /v1/invoices`
  - `POST /v1/invoices/{invoiceId}/validate`
  - `POST /v1/invoices/{invoiceId}/send`
- Componentes adicionados:
  - `InvoiceCreateRequest`
  - `InvoiceCreateResponse`
  - `InvoiceValidateResponse`
  - `InvoiceSendResponse`

### Adapter de provedor fiscal

- Interface: `FiscalProviderGateway` com metodos `issueInvoice`, `getInvoiceStatus`, `cancelInvoice`, `downloadXml`, `downloadPdf`.
- Implementacoes:
  - `FocusNfeGateway` (modo live por env var).
  - `MockFocusGateway` (fallback seguro quando credenciais nao estao configuradas).

### Variaveis de ambiente relacionadas

- `FOCUS_GATEWAY_MODE=mock|live`
- `FOCUS_API_BASE_URL`
- `FOCUS_API_TOKEN`
- `FOCUS_TIMEOUT_MS`

## 7) Status da entrega

- Entrega tecnica parcial executada e versionavel.
- Mudancas focadas em risco alto de producao (duplicidade e concorrencia), aderentes ao novo escopo solicitado pelo cliente.
