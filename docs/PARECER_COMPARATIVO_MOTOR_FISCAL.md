# Parecer comparativo — análise interna × recomendações de produto (motor fiscal)

**Projeto:** Emissão NFS-e (V12, n8n + Focus NFe + `fiscal-engine` TypeScript)  
**Documento:** anexo vivo para comitê / produto / engenharia  
**Data:** 23/04/2026  

---

## 1. Objetivo deste documento

Consolidar em um único arquivo:

1. **Alinhamento** entre a análise executiva detalhada (V12, regras fiscais, gaps) e o parecer resumido + matriz de riscos já existente em `docs/COMITE_EMISSAO_NF_PARECER_E_ANEXO.md`.
2. **Decisão de arquitetura:** desenvolver motor fiscal “completo” interno × adotar motor/provedor externo × **caminho híbrido recomendado**.
3. **Backlog de desenvolvimentos** priorizados (P0–P2), executáveis pelo time técnico.

**Como baixar / PDF**

- **Markdown (fonte):** `docs/PARECER_COMPARATIVO_MOTOR_FISCAL.md` — pode salvar direto do Explorer ou do Git.
- **Impressão em PDF:** abra `docs/PARECER_COMPARATIVO_MOTOR_FISCAL_PRINT.html` no Chrome ou Edge → **Ctrl+P** → destino **Salvar como PDF**.
- **PDF via Pandoc (opcional, se instalado):** `pandoc docs/PARECER_COMPARATIVO_MOTOR_FISCAL.md -o docs/PARECER_COMPARATIVO_MOTOR_FISCAL.pdf`

---

## 2. Convergência entre as análises

| Tema | Conclusão comum |
|------|------------------|
| **V12 — descrição × competência** | Ganho material de risco; implementação positiva; modos `off` / `warn` / `block` + persistência de aviso + parâmetro por tenant. |
| **Natureza do sistema** | Emissor orquestrado com validações e parametrização; **não** plataforma tributária autônoma com matriz municipal integral. |
| **Parecer de escala** | **Piloto / comercial assistido:** adequado. **Escala ampla** como “motor fiscal completo” sem matriz e governança: **inadequado**. |
| **Riscos centrais** | Alíquota/retenção/incidência; regime e cadastro do tenant; expectativa de que “o sistema decide imposto”; RTC/reforma em trilha cautelosa. |
| **Áreas (resumo)** | Operacional e técnico: aprováveis com observações. Fiscal e auditoria tributária “completa”: **com restrições** até matriz + checklist + relatório. |

---

## 3. Onde a análise detalhada (por regra) vai além do parecer de uma página

A análise por itens **3.1 a 3.7** (regime, municípios, ISS, retenção, códigos, competência, RTC) é **correta e necessária** para o comitê: o documento de uma página resume o **veredito**; esta seção carrega o **porquê** item a item.

- **3.1 Regime tributário:** envio e validação de formato ≠ validação do **regime real** da empresa; risco de parametrização errada do tenant.
- **3.2 Municípios:** validação IBGE e fluxos existem; **fallback** tomador/prestação pode ser fiscalmente perigoso sem regra contábil e sem trilha explícita ao usuário.
- **3.3 Alíquota ISS:** cálculo com parâmetros ≠ **seleção automática correta** sem tabela dinâmica auditável por município/serviço/regime.
- **3.4 Retenção:** aceitar tipo ≠ **motor decisório seguro** sem matriz e sem aprovação contábil por cenário.
- **3.5 Códigos:** avanço técnico relevante; aderência fiscal “completa” ainda **parcial** (semântica CNAE/LC 116 etc.).
- **3.6 Competência:** **atendido** com reforço V12 (principal ganho da versão).
- **3.7 RTC:** arquitetura preparada (`fiscal-engine`, fallback, trilha); **não** equivaler a conformidade definitiva com reforma tributária sem parecer jurídico/contábil e roadmap.

---

## 4. Motor fiscal interno × externo “homologado” — decisão recomendada

### 4.1 O que “homologado” costuma significar (NFS-e)

Em muitos contextos, **homologação** da nota ocorre no **ambiente do fisco + provedor** (ex.: Focus) e na **parametrização do contribuinte**, não num “motor fiscal único” que cubra todas as municipalidades e exceções automaticamente.

**Trocar de provedor** pode mitigar risco de **API / disponibilidade / roadmap nacional**, mas **não remove** a necessidade de **matriz por CNPJ**, **checklist** e **responsabilidade contábil**.

### 4.2 Motor fiscal “completo” apenas interno

**Não recomendado** como substituto do provedor e da contabilidade no curto/médio prazo: custo legislativo, manutenção por NT/município/reforma, concentração de risco jurídico e operacional.

### 4.3 Caminho híbrido (recomendado)

1. **Provedor de emissão** (Focus ou alternativa **avaliada** por SLA, cobertura, suporte, roadmap DPS/nacional): permanece como **autoridade de envio/autorização**.
2. **Motor interno de governança:** matriz fiscal versionada, resolução de parâmetros, bloqueios, warnings, relatório de auditoria por NF, integração com validações já existentes (V12, `fiscal-engine` legado/RTC).
3. **Fontes externas complementares (faseada):** bases de dados de alíquotas/códigos **quando licenciáveis e auditáveis**, ou integração com **ERP do cliente** — sempre com **humano no loop** onde a lei for ambígua ou local.

---

## 5. Backlog de desenvolvimentos (priorizado)

### P0 — Antes de escalar número de CNPJs

| ID | Entrega | Objetivo |
|----|---------|----------|
| P0-1 | **Checklist fiscal obrigatório** por tenant/CNPJ (persistido: quem, quando, versão) | Gate de ativação; evidência para comitê e auditoria. |
| P0-2 | **Política** `descricao_competencia_check`: padrão seguro para novos tenants; `block` para segmentos de risco | Alinha recomendação “modo block” à operação real. |
| P0-3 | **Fallback município tomador**: feature-flag por tenant, log, confirmação explícita na UX | Reduz risco fiscal que você identificou. |
| P0-4 | **Copy + manual interno/externo**: sistema aplica parâmetros aprovados; não substitui contador | Reduz mal-entendido comercial/operacional. |

### P1 — Comercial assistido “sólido”

| ID | Entrega | Objetivo |
|----|---------|----------|
| P1-1 | **Matriz fiscal versionada** (município × serviço × regime [× tomador se necessário] × vigência × fonte) | Base para alíquota e tributação consistentes. |
| P1-2 | **Motor de resolução** interno: match da matriz → payload; ambiguidade → `warn`/`block` + motivo | Fecha gap “cálculo existe mas seleção não está comprovada”. |
| P1-3 | **Regras de retenção** na matriz + testes por cenário aprovado pelo contador | Formaliza o que hoje é “aceita parâmetro”. |
| P1-4 | **Relatório de auditoria fiscal por NF** (parâmetros, versão matriz, checklist, V12, trilha fiscal-engine, IDs Focus) | Legível para contador; suporta escala multi-escritório. |

### P2 — Escala e qualidade

| ID | Entrega | Objetivo |
|----|---------|----------|
| P2-1 | **CNAE × serviço**: listas permitidos/bloqueados por tenant (evolução semântica) | Passo incremental sem prometer LC 116 completa no dia 1. |
| P2-2 | **Sugestão de divergência de regime** (API cadastro CNPJ, se aplicável): nunca sobrescrever sem aprovação | Reduz erro de cadastro; mantém responsabilidade explícita. |
| P2-3 | **Gate de release** workflow + migração SQL + testes (`npm test` + integração em CI quando houver ambiente) | Regressão controlada. |
| P2-4 | **Segundo provedor** só como **continuidade / DR**, não como atalho para matriz fiscal | Resiliência sem confusão de papéis. |

---

## 6. Síntese para voto do comitê

**Aprovar continuidade** do projeto em **piloto comercial controlado** com limite de escopo, acompanhamento contábil e **validação por CNPJ** antes de produção plena.

**Não aprovar**, neste momento, a narrativa de **“motor fiscal completo autônomo”** ou **auditoria tributária integral** sem implementação da camada P0–P1 acima.

**Arquitetura:** **híbrido** (provedor de emissão + **motor interno de governança e dados**), evitando tanto o “motor legislativo” proprietário quanto a ilusão de um **externo que elimina** matriz e contador.

---

## 7. Referências cruzadas no repositório

- `docs/COMITE_EMISSAO_NF_PARECER_E_ANEXO.md` — resumo de uma página + matriz Risco × Probabilidade × Mitigação (R1–R10).
- Workflow: `workflows/Emissor_NF_V12_Descricao_Competencia.json` (quando presente no clone).
- Motor TS: `src/modules/fiscal-engine/` (`tax-engine.ts`, `safe-fiscal-engine.ts`, políticas por tenant).

---

*Documento gerado para anexo de comitê e evolução de produto. Atualize a data e o changelog ao revisar após cada release relevante.*
