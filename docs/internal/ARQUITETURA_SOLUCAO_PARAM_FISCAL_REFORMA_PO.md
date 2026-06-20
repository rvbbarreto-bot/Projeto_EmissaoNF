# Solução recomendada (alto nível) — parametrização fiscal no BD, emissão Focus e reforma tributária

**Perspetivas:** PO · analista de requisitos · arquiteto de software · DBA  
**Leitura complementar:** contador / fiscal (validação legal e operacional)  
**Nota legal:** este documento **não** substitui orientação do CRC nem normas oficiais; cita fontes públicas para alinhamento de produto.

---

## 0) Contexto da reforma tributária (2026+) — o que importa para o sistema

### 0.1 Marco regulatório (resumo)

- **EC 132/2023** — diretrizes constitucionais da reforma do consumo.  
- **LC 214/2025** — regulamenta **IBS**, **CBS** e **IS**, transição e disposições comuns (texto oficial deve ser a referência jurídica).

### 0.2 Obrigações e documentos (visão produto)

A **Receita Federal** publica **orientações para 2026**, incluindo que, **a partir de 01/01/2026**, contribuintes ficam obrigados a **emitir documentos fiscais eletrónicos com destaque da CBS e do IBS**, individualizados por operação, conforme **Notas Técnicas** por tipo de documento — explicitamente incluindo **NFS-e** e outros DF-e.

- Fonte oficial (orientações):  
  https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/programas-e-atividades/reforma-consumo/orientacoes-2026  

No mesmo quadro, a RF descreve **dispensa de recolhimento** de IBS/CBS em condições de cumprimento de obrigações acessórias (fase de testes/calibragem) — o produto deve **registar** destaque e conformidade documental mesmo quando o valor recolhido for zero ou compensado.

### 0.3 Implicações para “só parametrizar no BD”

1. **Leiaute** dos documentos muda (campos IBS/CBS) — a **montagem do JSON** para Focus/plataforma nacional **não é só alíquota ISS municipal**; passa a envolver **classificação tributária** (ex.: cClassTrib, NCM/LC116 conforme o caso), **bases** e **destaques** conforme NT.  
2. **Cronograma longo** (transição até ~2033 em material divulgativo sobre a LC) — o sistema precisa de **versionamento por competência** e **feature flags** por tenant (já alinhado com `fiscal-engine` / policy no código).  
3. **Papel do contador:** homologar **tabelas de parâmetros**, **datas de vigência**, **regimes** (ex.: Simples com regras próprias em material de mercado para entrada escalonada) e **revisão periódica** contra NT/atos do **CGIBS** e RF.

---

## 1) Visão de PO — “melhor solução” em uma frase

**Parametrização no Postgres como fonte de verdade operacional** (por tenant, CNPJ, município IBGE, serviço, regime, vigência) **+ camada de aplicação** que resolve vigência/ambiguidade, monta o **payload Focus** e, quando necessário, **chama motor ou serviço oficial** (ex.: lógica RTC / calculadora RF em integrações futuras) — com **governança** (checklist, strict), **auditoria** e **preview antes de publicar** parâmetros.

Isto satisfaz o cliente (“busca no BD e monta JSON”) **sem** assumir risco único de “zero lógica”.

---

## 2) Analista de requisitos — requisitos funcionais e não funcionais

### 2.1 RF (funcionais)

| ID | Requisito |
|----|-----------|
| RF-01 | Dado **CNPJ emissor** + **competência** + **código de serviço** (e demais chaves acordadas), o sistema **obtém** parâmetros fiscais aplicáveis (ISS/retentions hoje; IBS/CBS quando exigido pelo leiaute). |
| RF-02 | Suportar **várias vigências** (histórico e futuro) sem sobrescrever silenciosamente linhas em produção. |
| RF-03 | Se **0** linhas → erro controlado; se **>1** linha → erro de **ambiguidade** (já espelhado no motor de matriz B.3). |
| RF-04 | **Publicação** de alterações: fluxo **preview → aprovação → apply** (já existe para CSV da matriz; estender a “pacotes” ou CNPJ). |
| RF-05 | **Rastreabilidade:** quem publicou, versão da tabela, `correlation_id` na emissão. |
| RF-06 | Integração **Focus**: mapeamento explícito **campo BD → campo JSON/API** por versão do conector. |

### 2.2 RNF (não funcionais)

- **Integridade referencial** (CNPJ pertence a tenant; IBGE válido).  
- **Performance:** índices por `(tenant_id, cnpj, vigencia)` ou chave natural da matriz.  
- **Segurança:** alteração de parâmetros só via **admin interno** ou rotina com token; sem SQL ad hoc em produção.  
- **Disponibilidade:** fallback documentado se Postgres indisponível (não emitir ou emitir em modo degradado acordado).  
- **Testabilidade:** fixtures por competência para CI.

### 2.3 Regras de negócio a fechar com contador (workshop)

- Simples Nacional vs lucro presumido/real para **cadastro** de alíquotas.  
- **ISS retido**, **substituição tributária**, **benefícios** municipais.  
- **NFS-e nacional vs município fora do ADN** (exceções operacionais).  
- **Transição IBS/CBS**: a partir de qual competência o payload **obriga** campos novos por tenant.

---

## 3) Arquiteto de software — desenho recomendado

### 3.1 Camadas

```
[ n8n / API emissão ]
        |
        v
+---------------------------+
|  Resolver de parâmetros  |  <- vigência, chave composta, ambiguidade
+---------------------------+
        |
        +------> [ Matriz / tabelas Postgres ]  (fonte primária ISS + metadados)
        |
        +------> [ Motor fiscal seguro ]       (RTC, fallbacks, validação cruzada - opcional/obrigatório por policy)
        |
        +------> [ Integração calculadora RF ] (futuro, se adotado - não duplicar lei em casa)
        |
        v
+---------------------------+
|  Builder payload Focus     |  <- versão do schema JSON + validação NT mínima
+---------------------------+
        |
        v
    [ Focus / ADN NFS-e ]
```

### 3.2 Por que não “apenas SELECT e JSON”

- **NT e XSD** mudam — o builder deve ser **versionado** (`payload_version`, `nt_reference`).  
- **Reforma** introduz **campos obrigatórios** mesmo em fase de testes — o builder não pode ignorar o leiaute porque a tabela só tenha `aliquota_iss`.  
- **Conflito de linhas** e **buracos de vigência** são regra de aplicação, não só de dados.

### 3.3 Alinhamento com o código existente

- **Matriz fiscal** (`013` + import B.2) — base para **município + serviço + regime + vigência**.  
- **Extensão natural:** tabela de **perfil por CNPJ** (defaults, vínculo escritório → matriz).  
- **`SafeFiscalEngine` + policy** — para **RTC / legado** e logs `FISCAL_*` (`docs/FISCAL_RTC_ENGINE.md`).  
- **Governança Wave 1** — independente da origem da alíquota, continua a **bloquear** emissão se strict e checklist/termos pendentes.

### 3.4 Integração com “contador na internet”

O mercado contábil e a RF recomendam: **atualizar ERP/emissor**, **testar em homologação**, **rever NCM/LC116/classificação**, **acompanhar NT**. Referências úteis para o **time do cliente** (não normativas isoladas): artigos de contabilidade e RF já citados; **sempre** cruzar com **NT do modelo nacional de NFS-e** e comunicados do **CGIBS**.

---

## 4) DBA — modelo de dados (alto nível)

### 4.1 Princípios

- **Separar** “cadastro comercial” (CNPJ, municipio_sede) de “**parâmetro fiscal aplicável**” (linhas versionadas).  
- Toda linha com **`valid_from` / `valid_to`** (ou só `valid_from` + próxima linha), **`matrix_version`**, **`source_label`**.  
- **Constraints** UNIQUE na chave natural acordada (como na `uq_fiscal_matrix_natural` atual).  
- **Índices** para consulta por competência (range scan em datas).  
- **Auditoria:** tabela `fiscal_parameter_publish_audit` (opcional) com diff ou hash do CSV aplicado.

### 4.2 Operação

- Carga inicial via **CSV** (já suportado para matriz) + **job de validação** noturno.  
- **Rollback:** manter pacotes versionados; `apply` grava versão ativa por tenant.

### 4.3 Migrações

- Alterações de schema **sempre** com migração numerada + rollback script em homologação.

---

## 5) Decisão e próximos passos (backlog sugerido)

1. **Workshop 90 min** — PO + arquiteto + **contador parceiro** + eng: fechar chave natural e mapa Focus v1.  
2. **Épico “Perfil CNPJ”** — tabela + API interna de leitura para n8n.  
3. **Épico “Builder Focus vN”** — mapeamento + testes com homologação Focus.  
4. **Épico “Reforma 2026”** — acompanhar NT NFS-e; estender payload; flags por tenant (`rtcDeclarativeEffectiveFrom`, etc., já no espírito do `fiscal-engine`).  
5. **Critério de aceite:** “para conjunto de casos de teste aprovados pelo contador, o JSON gerado passa validação do emissor em homologação”.

---

## 6) Referências (links)

| Tema | URL |
|------|-----|
| Orientações RF 2026 (consumo / DF-e) | https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/programas-e-atividades/reforma-consumo/orientacoes-2026 |
| Análise prévia “BD vs motor” (interno) | `docs/internal/ANALISE_PARAMETRIZACAO_BD_VS_MOTOR_FISCAL.md` |
| Motor RTC / legado (interno) | `docs/FISCAL_RTC_ENGINE.md` |
| Import matriz CSV (interno) | `docs/internal/API_MATRIZ_FISCAL_CSV_B2.md` |

---

*Documento vivo: revisar após cada NT relevante para NFS-e / IBS-CBS e após workshops com contador.*
