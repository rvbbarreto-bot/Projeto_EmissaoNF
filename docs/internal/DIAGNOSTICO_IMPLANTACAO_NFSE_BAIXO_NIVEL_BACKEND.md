# Desenvolvimento — Backend (extraído do documento de diagnóstico)

> Documento derivado do *Documento Técnico de Baixo Nível* (diagnóstico de implantação segura). Seções de interface, formulários e UX estão no arquivo complementar: `DIAGNOSTICO_IMPLANTACAO_NFSE_BAIXO_NIVEL_FRONTEND.md`.

---

## 1. Objetivo (visão backend)

Garantir controles técnicos mínimos no servidor, banco, integrações e filas para operação segura, auditável e **não confiável apenas no cliente**.

O sistema não deve emitir nota **diretamente** após o preenchimento; o backend materializa o pipeline, persistência, filas e integridade.

---

## 2. Princípio central — pipeline (camada de serviço e persistência)

O back-end implementa, persiste e orquestra:

```text
Validação estrutural (servidor)
Validação fiscal
Validação de regras parametrizadas
Geração de prévia (dados para UI)
Registro de confirmação do cliente
Confirmação fiscal/contábil quando necessário
Envio para API fiscal (via fila/assíncrono)
Registro de retorno
Auditoria completa
```

*(A entrada de dados e a exibição de prévia pertencem ao documento de frontend; o contrato de API e transições de estado pertencem ao backend.)*

---

## 3. Estados da nota fiscal (modelo de dados e transições)

O banco deve refletir status explícitos:

`DRAFT` · `VALIDATION_ERROR` · `PENDING_CLIENT_CONFIRMATION` · `CLIENT_CONFIRMED` · `PENDING_FISCAL_REVIEW` · `APPROVED_FOR_ISSUE` · `QUEUED_FOR_ISSUE` · `PROCESSING` · `ISSUED` · `REJECTED` · `CANCEL_REQUESTED` · `CANCELLED` · `FAILED`

**Responsabilidade backend:** regras de transição, consistência, impedir estados inválidos e alinhar com fila/integração.

---

## 4. Validação de campos obrigatórios

### 4.2 Validação no back-end (obrigatória)

Repetir **todas** as validações no servidor. Nenhuma emissão exclusivamente “porque veio do front”.

Exemplo: se `valor_servico` for nulo, zero ou negativo — bloquear, gravar erro, retornar mensagem estável (código + texto).

### 4.3 Validação no banco de dados

Constraints para dados críticos, por exemplo:

- `valor_servico > 0`
- `cnpj_emitente IS NOT NULL`
- `tenant_id IS NOT NULL`
- `status IS NOT NULL`
- `created_at IS NOT NULL`

---

## 5. Validação fiscal

Diferente de “campo preenchido”: CNPJ/código de serviço/município **coerente com regra e tenant**.

### 5.1 CNPJ do emitente

Verificar existência, ativo, vínculo com contabilidade/tenant, certificado/credencial, parametrização mínima, autorização de emissão.  
Bloquear e registrar em log de segurança se CNPJ não pertencer ao tenant.

### 5.2 Tomador

CPF/CNPJ, identificação, endereço quando exigido, município, UF, e-mail quando obrigatório, inscrição municipal se aplicável.

### 5.3 Município

Prestador, tomador, incidência, regra ativa, suporte pelo sistema.  
**Sem regra ativa:** enviar para revisão fiscal e bloquear emissão automática.

### 5.4 Código de serviço

Confrontar regra parametrizada (código municipal, LC 116 quando couber, descrição, alíquota, retenção, complementos).

---

## 6. Confirmação de emissão (persistência e integridade)

### 6.2 Registro imutável da confirmação (servidor + BD)

Campos mínimos sugeridos: `nf_id`, `tenant_id`, `user_id`, `confirmed_at`, `ip_address`, `user_agent`, `payload_snapshot`, `confirmation_text`, `confirmation_hash`.  
A confirmação deve amarrar **a versão** da nota confirmada (não apenas boolean).

### 6.3 Bloqueio após confirmação

Se campo fiscal crítico for alterado após confirmação: reverter status para `PENDING_CLIENT_CONFIRMATION` e auditar.  
**Campos críticos:** tomador, prestador, valor, descrição, código de serviço, município, alíquota, retenção, competência.

---

## 7. Aprovação fiscal (contábil)

### 7.1 Regras de envio para revisão fiscal

Homologação, município/CNPJ novos, limites de valor, retenção, divergência regra x payload, alteração sensível, padrão fora do comum, histórico de rejeições.

### 7.2 Registro de aprovação fiscal

`nf_id`, `approved_by`, `approved_at`, `approval_type`, `fiscal_rule_version`, `comments`, `payload_snapshot` — vinculado à versão da regra usada.

---

## 8. Parametrização fiscal (banco)

### 8.1 Tabela de regras fiscais (esquema sugerido)

`fiscal_rule` com `tenant_id`, `cnpj_emitente`, `municipio_codigo`, `codigo_servico`, flags de exigência, `regra_json`, `status`, `version`, vigência, auditoria de criação/aprovação.

### 8.2 e 8.3 Status e versionamento

Fluxo `DRAFT` → aprovação; somente `APPROVED` em produção. Não editar regra aprovada in-place: nova versão.

---

## 9. Motor de validação (domínio)

- Carregar regra aplicável; exigir regra aprovada.  
- Calcular/validar alíquota, retenção, campos do município.  
- Comparar payload x parâmetros.  
- Retornar `BLOCKER`, `WARNING`, `INFO` e decisão final.

Exemplo de resposta (contrato de API) — vide seção 9.3 do documento original (JSON com `decision`, `errors`, `warnings`, `infos`).

---

## 10. Fila de emissão

Assíncrono, proteção a instabilidade, duplicidade e timeout. Tabela sugerida `nf_issue_queue` com status (`PENDING`, `LOCKED`, `PROCESSING`, `DONE`, `FAILED`, `RETRY_SCHEDULED`, `DEAD_LETTER`), tentativas e lock.

### Idempotência

Chave por `tenant_id + cnpj_emitente + controle interno` ou `nf_id`. Não reemitir se `ISSUED`.

---

## 11. Integração com API fiscal

- Persistir `nf_payload_snapshot` (payload, hash) antes do envio.  
- Persistir `nf_provider_response` (status HTTP, corpo, erro).  
- Classificação: `VALIDATION_ERROR`, `PROVIDER_ERROR`, `PREFEITURA_ERROR`, `TIMEOUT`, `AUTH_ERROR`, `NETWORK_ERROR`, `UNKNOWN_ERROR`.

---

## 12. Auditoria obrigatória

Eventos: CRUD de nota, validações, confirmação, aprovação, fila, envio, retorno, rejeição, cancelamento, regras, permissões, acesso negado.

Estrutura sugerida `audit_log` com `before_data` / `after_data` — **append-only** (sem update/delete de linhas de auditoria, retenção e exportação conforme política).

---

## 13. Controle de acesso (RBAC — aplicação e API)

Perfis sugeridos: `MASTER_ADMIN`, `CONTABILIDADE_ADMIN`, `CONTADOR_SENIOR`, `OPERADOR`, `CLIENTE_ADMIN`, `CLIENTE_OPERADOR`, `AUDITOR`, `SUPORTE_INTERNO`.

A **matriz de permissões** deve ser aplicada no servidor (autorização em toda rota/ação); o front apenas reflete o que o back autoriza.

---

## 14. Isolamento multi-tenant

`tenant_id` em tabelas operacionais. **Toda** query com filtro de tenant. RLS no PostgreSQL quando o projeto suportar operação com policies consistentes.

---

## 15.1 Segredos (backend/infra)

Variáveis de ambiente, secret manager, criptografia em repouso se necessário. **Nunca** depender de segredo exposto no front.

---

## 16. Prevenção de emissão duplicada (sistema)

Idempotência, status transacionais, lock de fila, checagem pré e pós-timeout. Regras como bloquear nova tentativa manual em `PROCESSING` e bloquear reemissão em `ISSUED`.

---

## 17. Cancelamento

Fluxo com registro de motivo, aprovação, chamada à API, retorno, atualização de status, prazos legais/municipais, logs.

---

## 18. Tratamento de exceções

Separar **erro técnico** (retry, alerta, não reclassificar como rejeição fiscal) de **erro fiscal** (correção, revisão, sem retry cego).

---

## 19. Observabilidade (servidor e produto)

Métricas e alertas: volume por estado, rejeições, fila parada, erros por CNPJ/município/provedor, SLA de processamento, regras pendentes, auth failures, etc. *(Dashboards de visualização: ver documento frontend se aplicável.)*

---

## 20. Backup e recuperação

Banco, regras, notas, logs, payloads, respostas, arquivos fiscais, configs de tenant — política de backup, retenção, teste de restore.

---

## 21. Critérios mínimos — lados técnicos de back/serviço

Validação server-side, logs, tenant, perfis, regras versionadas, idempotência/fila, payload e retorno, erros, cancelamento — com contrato e termos alinhados ao negócio.

---

## 22. Estratégia de implantação (homologação e piloto)

Etapas 1–4: validação de cenários técnicos, piloto com volume controlado, emissão assistida, automação gradual com exceções revisadas. *(Comunicação com usuário: complementar com frontend.)*

---

## 23. Posicionamento (implicações de API e contrato)

Não expor “100% automático” como promessa de backend sem governança; expor **automação com regras e trilha de auditoria**.

---

## 24. Conclusão (backend)

Fundamentos: validação em camadas, auditoria, aprovação fiscal, versionamento, RBAC, tenant, fila, idempotência, rastreabilidade de payload/retorno.
