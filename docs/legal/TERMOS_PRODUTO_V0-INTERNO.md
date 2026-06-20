# Termos e limites do produto — versão interna (placeholder)

**Identificador de versão:** `TOS-SAAS-2026-04-23-INT`  
**Status:** **V0 — texto interno / comitê** — **não** substitui revisão jurídica formal nem contrato assinado com cliente.  
**Campo técnico:** persistir em `automacao.tenants.terms_of_service_version` após aceite.

---

## 1. Prazo para versão definitiva

| Marco | Prazo |
|-------|--------|
| **Revisão jurídica** (advogado contratante ou assessoria) concluída | **até 90 dias corridos** a partir da data desta versão (prorroável por escrito do comitê) |
| **Substituição do placeholder** | Publicar `TOS-SAAS-…-DEF` + migração de referência + comunicação a pilotos |

Enquanto a versão definitiva não existir, **piloto assistido** deve usar este V0 **somente** com registro explícito de que o cliente leu o rascunho e aceitou os limites (carimbo em `terms_of_service_accepted_at`).

---

## 2. Resumo executivo (copy curta sugerida ≤ 280 caracteres)

> O sistema organiza dados e envia sua NFS-e ao provedor Focus; **não substitui** seu contador. **Você** é responsável por regime, códigos de serviço, alíquota, município e retenção. Leia os termos completos antes de emitir.

---

## 3. Limites do produto (corpo resumido para jurídico expandir)

1. **Orquestração e validação técnica:** o software facilita coleta de dados, consistência de formato e políticas configuradas pelo escritório; **não** constitui parecer fiscal, contábil ou jurídico.

2. **Provedor de emissão:** a autorização da NFS-e depende do **provedor** (ex.: Focus NFe) e do **fisco** competente. Rejeições e obrigações acessórias permanecem de responsabilidade do **contribuinte** e de seu **contador**.

3. **Parâmetros fiscais:** alíquotas, retenções, códigos de serviço, município de incidência e regime tributário informados ou aceitos pelo fluxo são de **responsabilidade do cliente/fornecedor de dados**, salvo acordo escrito específico que mencione escopo diferente.

4. **Dados de entrada:** canais como WhatsApp podem conter erros; confirmações explícitas e checklists de ativação reduzem risco, mas **não eliminam** a necessidade de supervisão profissional.

5. **Reforma tributária / RTC:** funcionalidades em modo declarativo ou legado seguem **roadmap técnico** e **orientação externa**; não há garantia de conformidade futura sem atualização contratual e técnica.

6. **Disponibilidade:** metas de SLA, se existirem, constarão em anexo comercial; indisponibilidade do provedor ou do fisco não implica multa além do contratado.

---

## 4. Aceite (registro mínimo)

Ao prosseguir, o signatário declara que leu esta versão (`TOS-SAAS-2026-04-23-INT` ou substituta) e concorda em registrar o aceite no sistema para auditoria.

**Próxima ação jurídica:** transformar esta estrutura em **Contrato de Licença de Uso (CLU)** ou **Termo de Uso** específico da Exeq, com cláusulas de LGPD, limitação de responsabilidade conforme permitido em lei, e foro.
