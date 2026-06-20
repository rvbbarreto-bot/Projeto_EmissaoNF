# Decisão de produto — modo estrito de emissão (`strict_emission_enabled`)

**Status:** aprovado para execução Wave 1 (comitê / PO).  
**Campo técnico:** `automacao.tenants.strict_emission_enabled` (migração `012_wave1_governance_checklist_strict_terms.sql`).  
**Data de vigência da decisão:** 23/04/2026.

---

## 1. Definição

| Valor | Comportamento |
|-------|----------------|
| `false` | Emissão **não** é bloqueada pelo gate de checklist no backend (comportamento legado compatível). Avisos fiscais (ex.: V12 `warn`) seguem políticas existentes. **Ainda recomenda-se** preencher checklist em piloto para rastreabilidade operacional. |
| `true` | **Modo estrito (piloto assistido):** qualquer caminho que represente “emissão definitiva” em produção assistida **deve** falhar se não houver conclusão válida na tabela `automacao.tenant_fiscal_checklist_completion` para o par `(automacao_tenant_id, cnpj_emissor)` na **`checklist_version` ativa** publicada em `automacao.fiscal_checklist_template`, **e** se o comitê exigir termos: `terms_of_service_version` + `terms_of_service_accepted_at` preenchidos conforme política de onboarding. |

**Implementação do gate:** API interna e/ou nó no n8n (contrato documentado em `docs/staging/STAGING.md` e runbook Wave 1). Não duplicar regra só em WhatsApp.

---

## 2. Decisão de default (comitê)

| Cenário | Valor default |
|---------|----------------|
| **Novos tenants** provisionados para **piloto comercial assistido** após aplicação da migração 012 | `strict_emission_enabled = **true**` (definido no **provisionamento** ou checklist de go-live manual até existir E.1). |
| **Tenants existentes** em produção antes da Wave 1 | Permanecer `false` até **ação explícita** documentada (migração assistida + sign-off fiscal + preenchimento do checklist v1). |
| **Homologação / dev** | Livre; staging deve espelhar decisão do piloto quando testar gate. |

> O **DEFAULT no PostgreSQL** da coluna permanece `FALSE` para não alterar comportamento de bancos já em operação sem revisão linha a linha. O “default comercial” **true** para novos pilotos é responsabilidade do **processo de provisionamento**, não do `DEFAULT` SQL.

---

## 3. O que o modo estrito **bloqueia** vs **não bloqueia** (Wave 1)

**Hard block (exemplos):**

- Emissão com `strict_emission_enabled = true` sem registro de checklist completo na versão vigente.
- (Se política ligada) Ausência de aceite de termos na versão exigida.

**Não é escopo do modo estrito:**

- Substituir validação do **Focus** ou do fisco.
- Garantir alíquota correta em todos os municípios (isso exige matriz + motor Wave 2, com sign-off próprio).

---

## 4. Revisão

Alteração desta decisão: **PO + registro em ata**; impacto fiscal material: **consultor fiscal / contador parceiro**.
