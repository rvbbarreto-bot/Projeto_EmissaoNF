# API interna — matriz fiscal CSV (B.2 preview / apply)

**Prefixo:** `/internal/admin`  
**Auth:** header `x-platform-admin-token` = `PLATFORM_ADMIN_TOKEN`  
**Pré-requisito:** migração `013_fiscal_parameter_matrix_stub.sql` aplicada (`automacao.fiscal_parameter_matrix_row`).

---

## Formato CSV

- **Encoding:** UTF-8.  
- **Separador:** vírgula (`,`).  
- **Primeira linha:** cabeçalho obrigatório (nomes exatos):

`matrix_version,ibge_municipio_code,codigo_servico,regime_tributario,vigencia_inicio,vigencia_fim,aliquota_iss,source_label`

- **Datas:** `YYYY-MM-DD`. `vigencia_fim` vazio = sem fim (`NULL` no Postgres).  
- **aliquota_iss:** opcional; decimal com ponto (ex.: `5.25`). Vazio = `NULL`.  
- **Limite:** 5000 linhas de dados (excl. cabeçalho).

---

## `POST /internal/admin/fiscal-matrix/csv-preview`

**Body JSON:** `{ "csv_text": "<texto completo do CSV>" }`

**200:** `{ "ok": true, "row_count": n, "rows_sample": [ ... até 5 linhas ] }`  
**400:** `{ "ok": false, "errors": [ { "line": n, "message": "..." } ] }`

Não grava na base — apenas valida e devolve amostra.

---

## `POST /internal/admin/fiscal-matrix/csv-apply`

**Body JSON:** `{ "csv_text": "..." }`

Executa `INSERT ... ON CONFLICT` na chave natural da tabela (atualiza `aliquota_iss` e `source_label` em conflito).

**200:** `{ "ok": true, "affected_rows": n }`  
**400 / 503 / 500:** conforme validação, schema em falta, ou erro SQL.

**Fluxo recomendado (PO + fiscal):** sempre **preview** com o mesmo ficheiro → revisão humana → **apply** em janela acordada.

---

## Exemplo mínimo

```csv
matrix_version,ibge_municipio_code,codigo_servico,regime_tributario,vigencia_inicio,vigencia_fim,aliquota_iss,source_label
2026-04-piloto,3550308,1.01,simples_nacional,2026-01-01,,5.0,homologacao-fiscal
```
