# V11A — alinhamento ao prompt (estável / produção controlada)

Mapa objetivo → implementação no repositório. Stack: n8n, PostgreSQL, Focus NFe.

## 1. Contexto e papel

| Papel | Incorporação |
|-------|----------------|
| Arquiteto | Gate **após** `ref_nf`; auditoria em tabela dedicada; reidratação do item após Postgres antes do HTTP de emissão (padrão herdado do V11). |
| Eng. software | Workflow `Emissor_NF_V11A_Estavel.json` + scripts `apply-v11a-estavel.mjs` e snippet do gate. |
| DBA | Migrações `005` + `006`; `fiscal_audit_log` com `UNIQUE(ref_nf)` para `ON CONFLICT`. |
| QA | Cenários na secção 7. |

## 2. Objetivo

| Exigência | Como foi atendida |
|-----------|-------------------|
| Gate fiscal obrigatório | Nó **V11A \| Gate fiscal determinístico** em **todos** os fluxos de emissão (após `Preparar Ref NF`). |
| Bloqueio determinístico | Regras em código (segmento + validações numéricas); **IF** `v11a_gate_ok` → não segue para `Salvar` / Focus se falso. |
| Auditoria completa | `automacao.fiscal_audit_log` + atualizações de `payload_envio` / `payload_resposta` / status; mantém-se também `fiscal_audit_package` em `notas_fiscais` (V11). |
| Isolamento multi-tenant | `tenant_id` e `tenant_segment` em cada linha de auditoria; políticas por tenant em `automacao.tenants` (005 + 006). |

## 3. Escopo técnico

### 3.1 Gate fiscal (antes da chamada HTTP Focus)

- **Executado antes** do nó `Emitir NF Focus` (e antes de `Salvar Solicitacao NF`, que precede a montagem do payload).
- **Sem HTTP Focus** no ramo de falha: apenas `INSERT` em `fiscal_audit_log` + WhatsApp.
- **Registro de auditoria** em bloqueio e em aprovação.

### 3.2 Dados mínimos obrigatórios (gate)

Validados no snippet: `tenant_id`, `tenant_segment` (valores conhecidos), `cnpj_prestador` (14), documento tomador (11 ou 14), `nome_tomador`, `codigo_municipio_prestacao` (7), `codigo_tributacao_nacional_iss` (6 dígitos via `codigo_servico` / campos tenant), `descricao`, `valor > 0`, `data`.  
Regras adicionais por segmento para `codigo_municipio_tomador` e NBS (corretora strict).

### 3.3 Segmentos

| Segmento | Comportamento |
|----------|----------------|
| `corretora_seguros` | Município tomador 7 dígitos obrigatório; NBS obrigatório se `fiscal_corretora_strict`; perfis segurado/seguradora quando strict. |
| `servico_ti` | Município tomador obrigatório **se** houver endereço do tomador. |
| `generico` | Município tomador obrigatório **se** houver endereço (compatível com fluxo anterior). |

### 3.4 Multi-tenant

- `tenant_id` obrigatório no gate e na auditoria.
- Parametrização: colunas 005 + `tenant_segment` ampliado em 006.

### 3.5 Auditoria (campos)

| Campo | Onde |
|-------|------|
| `payload_envio` | `UPDATE` após pré-validador (`payload_focus` escapado). |
| `payload_resposta` | `UPDATE` após `Tratar Retorno NF` (JSON retorno) ou ramo de erro. |
| `status` | `bloqueado_gate`, `gate_aprovado`, `payload_registrado`, `emitido_*`. |
| `motivo_bloqueio` | `INSERT` bloqueio + opcional em erro. |
| `timestamp` | `created_at` / `updated_at`. |

## 4. Fora do escopo

- IBS/CBS no XML oficial; retenções federais completas — **não** implementados nesta entrega.

## 5. Modelagem de dados

- **005:** colunas tenant corretora (já existente).
- **006:** `fiscal_audit_log` + `CHECK` em `tenant_segment` incluindo `servico_ti`.

## 6. Orquestração (resumo)

`… → Completo → Preparar Ref NF → V11A Gate → IF → (audit ok → Salvar → … → Pré-validar → escape → UPDATE payload) → … → Emitir Focus → … → UPDATE resposta`

Falha gate: `INSERT bloqueado_gate` → WhatsApp — **sem** Focus.

## 7. Testes (QA)

1. **Sem município tomador** (corretora): bloqueio + linha `bloqueado_gate` em `fiscal_audit_log`.
2. **Corretora sem NBS** (strict, sem padrão tenant): bloqueio.
3. **Emissão válida**: `gate_aprovado` → `payload_registrado` → `emitido_sucesso` (ou `emitido_processando` conforme status bruto) + `payload_resposta` preenchido.

## 8. Erro fiscal crítico (mitigação)

- **Emissão com dados inválidos:** gate + pré-validador Focus (camada dupla).
- **Sem auditoria:** exige migração `006`; falha de `INSERT`/`UPDATE` deve aparecer no log do n8n.
- **Município incorreto:** validação de 7 dígitos; corretora sempre exige tomador.

## 9. Critérios de aceite

| Critério | Estado |
|----------|--------|
| 100% auditável (com `ref`) | Atendido para tentativas que passam por `Preparar Ref NF` (linha em `fiscal_audit_log`). |
| 0 emissão sem validação | **Focus** só após gate + cadeia existente; não há HTTP de emissão no ramo bloqueado. |
| 0 fallback | **Parcial:** fallback de município no **pré-validador** continua **ligado por default** no BD (`fiscal_allow_municipio_tomador_fallback = true`); para “zero fallback” operacional, definir `FALSE` por tenant (corretora). |

## 10. Diretriz final

Prioridade dada a **segurança fiscal** (gate + bloqueio), **rastreabilidade** (`fiscal_audit_log` + `notas_fiscais`) e **previsibilidade** (segmentos explícitos e script de geração do workflow).

## Comandos úteis

```bash
node scripts/apply-v11a-estavel.mjs
```

Após alterar o snippet `workflows/snippets/v11a-gate-deterministic.js`, volte a executar o script acima.
