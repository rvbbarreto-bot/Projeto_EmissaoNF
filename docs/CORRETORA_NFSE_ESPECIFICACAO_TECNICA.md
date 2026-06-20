# Especificação técnica — V11 Corretora Seguros (n8n + Postgres)

## 1. Escopo desta versão

Implementado nesta entrega (otimização de tempo vs. roadmap completo analisado):

1. **Parametrização por tenant** para segmento corretora e políticas fiscais mínimas.
2. **Gate fiscal pré-emissão** (bloqueio com mensagem ao cliente) para reduzir erro operacional.
3. **NBS padrão** aplicado a partir do tenant quando o canal não informa.
4. **Controle explícito** do fallback `município tomador ← município prestação` via coluna booleana.
5. **Persistência de trilha** (`fiscal_audit_trail`, modos RTC, resumo payload) em `automacao.notas_fiscais.fiscal_audit_package` após o pré-validador.
6. **Reidratação** do item de fluxo após o `UPDATE` Postgres para não perder `payload_focus` no nó `Emitir NF Focus`.

Fora de escopo imediato (backlog): mapeamento RTC → grupo IBSCBS oficial na DPS, XSD automatizado, matriz completa de retenções federais, cancelamento/estorno parametrizado.

## 2. Migração de banco

Arquivo: `db/migrations/005_corretora_seguros_fiscal.sql`

### 2.1 `automacao.tenants` — novas colunas

| Coluna | Tipo | Default | Descrição |
|--------|------|---------|-----------|
| `tenant_segment` | `TEXT NOT NULL` | `'generico'` | `generico` \| `corretora_seguros` |
| `fiscal_corretora_strict` | `BOOLEAN NOT NULL` | `FALSE` | Ativa validações extras no gate. |
| `fiscal_allow_municipio_tomador_fallback` | `BOOLEAN NOT NULL` | `TRUE` | `FALSE` desliga o uso de município da prestação como tomador no pré-validador. |
| `fiscal_corretora_codigo_nbs_padrao` | `TEXT NULL` | — | NBS sugerido pelo contador. |
| `fiscal_corretora_perfil_padrao` | `TEXT NOT NULL` | `'livre'` | `livre` \| `segurado` \| `seguradora` |

**Constraints:** `CHK` em `tenant_segment` e `fiscal_corretora_perfil_padrao`.

### 2.2 `automacao.notas_fiscais`

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| `fiscal_audit_package` | `JSONB NULL` | Preenchido pelo nó `Corretora | Persistir trilha fiscal`. |

**Ordem de execução:** aplicar migração **antes** de importar/ativar o workflow V11 no n8n. Sem as colunas, o `SELECT` do nó `Resolver Tenant SaaS` falha.

## 3. Workflow n8n

Arquivo: `workflows/Emissor_NF_V11_Corretora_Seguros.json`  
Gerador (idempotente parcial): `scripts/build-v11-corretora-workflow.mjs` (fonte: `Emissor_NF_V10_RTC_Fiscal - Copia.json`).

### 3.1 Alterações no `Resolver Tenant SaaS`

Inclusão no `SELECT` das colunas da secção 2.1 (com `COALESCE` para defaults).

### 3.2 Nó `Corretora | Gate fiscal` (Code)

- Entrada: saída de `Completo Para Emitir?` (ramo positivo).
- Lógica:
  - Se `tenant_segment !== 'corretora_seguros'`: `corretora_gate_ok = true`.
  - Se corretora e `fiscal_corretora_strict`:
    - Com qualquer campo de endereço do tomador preenchido → exige `tomador_codigo_municipio` com 7 dígitos numéricos.
    - `fiscal_corretora_perfil_padrao = seguradora` → CPF/CNPJ tomador deve ter 14 dígitos.
    - `fiscal_corretora_perfil_padrao = segurado` → deve ter 11 dígitos (CPF).
  - Injeta `codigo_nbs` a partir de `fiscal_corretora_codigo_nbs_padrao` se vazio.
- Saída: `corretora_gate_ok`, `corretora_gate_erros`, `mensagem_saida` (se bloqueado).

### 3.3 Nó `Corretora Gate OK?` (IF)

- `true` → `Preparar Ref NF` (fluxo existente).
- `false` → `Corretora | Preparar WhatsApp bloqueio` → `Pode Enviar?` (reutiliza envio WhatsApp).

### 3.4 Nó `AJUSTE SÊNIOR | Pré-validar Payload Focus1`

- Versão interna: `PRE_VALIDADOR_VERSAO = 'v3.4.0-corretora'`.
- Substituição lógica: `usarFallbackMunicipioTomadorPelaPrestacao` só é verdadeiro se `fiscal_allow_municipio_tomador_fallback` (tenant) for verdadeiro **e** os demais flags do merge permitirem.

### 3.5 Nós `Corretora | Persistir trilha fiscal` + `Corretora | Reidratar pós-audit`

- **Persistir:** `UPDATE automacao.notas_fiscais SET fiscal_audit_package = … WHERE referencia_externa = ref_nf`.
- Conteúdo JSON mínimo: `workflow`, `fiscal_resolved_mode`, `fiscal_intended_mode`, `fiscal_fallback_applied`, `fiscal_fallback_reason`, `fiscal_audit_trail`, `payload_focus_resumo`.
- **Reidratar:** lê o item do nó `AJUSTE SÊNIOR | Pré-validar Payload Focus1` e reenvia ao `Emitir NF Focus` (workaround ao comportamento padrão do nó Postgres no n8n).

## 4. Configuração por corretora (exemplo SQL)

```sql
UPDATE automacao.tenants
SET
  tenant_segment = 'corretora_seguros',
  fiscal_corretora_strict = TRUE,
  fiscal_allow_municipio_tomador_fallback = FALSE,
  fiscal_corretora_codigo_nbs_padrao = '1234567', -- exemplo; validar com contador
  fiscal_corretora_perfil_padrao = 'seguradora'
WHERE slug = 'minha-corretora';
```

Para **manter comportamento V10** em um tenant:

```sql
UPDATE automacao.tenants
SET tenant_segment = 'generico', fiscal_corretora_strict = FALSE
WHERE slug = 'tenant-legacy';
```

## 5. Testes recomendados

1. Tenant `generico`: emissão feliz caminho idêntico ao V10 (sem bloqueio gate).
2. Corretora `strict` sem `tomador_codigo_municipio` e com CEP → deve bloquear e enviar mensagem.
3. Corretora com `fiscal_allow_municipio_tomador_fallback = false` e sem município tomador → endereço omitido no payload (warning no debug), sem usar fallback.
4. Após emissão: `SELECT fiscal_audit_package FROM automacao.notas_fiscais WHERE referencia_externa = '…'` preenchido.

## 6. Riscos e mitigação

| Risco | Mitigação |
|-------|-----------|
| Migração não aplicada | Checklist deploy: rodar `005` antes de ativar workflow. |
| JSON grande no `fiscal_audit_package` | Evoluir para truncar ou armazenar XML em objeto separado. |
| Perfil `segurado`/`seguradora` incorreto | Ajuste via SQL + parecer contábil; gate é configurável. |

## 7. Manutenção do gerador

Para regenerar o JSON após editar a cópia V10:

```bash
node scripts/build-v11-corretora-workflow.mjs
```

Revisar conexões se o workflow base for alterado manualmente (o script assume nomes de nós estáveis).

## 8. V11A — implementação alinhada ao prompt “estável / produção controlada”

- **Workflow:** [`workflows/Emissor_NF_V11A_Estavel.json`](../workflows/Emissor_NF_V11A_Estavel.json) (gerado por `node scripts/apply-v11a-estavel.mjs` a partir do V11).
- **Migração adicional:** [`db/migrations/006_v11a_fiscal_audit_log.sql`](../db/migrations/006_v11a_fiscal_audit_log.sql) — tabela `automacao.fiscal_audit_log` + segmento `servico_ti`.
- **Gate determinístico (snippet):** [`workflows/snippets/v11a-gate-deterministic.js`](../workflows/snippets/v11a-gate-deterministic.js) — incorporado no nó `V11A | Gate fiscal determinístico`.
- **Ordem crítica:** `Preparar Ref NF` → gate → **sem** chamada Focus se bloqueado → `INSERT` em `fiscal_audit_log` → após pré-validação `UPDATE` com `payload_envio` → após retorno Focus `UPDATE` com `payload_resposta`.
- **Deploy:** aplicar `006` **depois** de `005`. Importar workflow V11A no n8n e desativar/rotacionar V11 conforme política interna.

Documento de checklist do prompt: [V11A_PROMPT_IMPLEMENTACAO.md](V11A_PROMPT_IMPLEMENTACAO.md).
