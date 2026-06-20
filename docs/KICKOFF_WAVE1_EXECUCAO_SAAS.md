# Kickoff Wave 1 — execução SaaS (artefatos de time sênior)

**Referência normativa interna:** `docs/PLANO_DESENVOLVIMENTO_SAAS.md`  
**Papel:** Arquitetura SaaS multi-tenant, Backend, PO B2B fiscal, Consultor fiscal BR/NFS-e, SRE/DevOps, Ops/Suporte.  
**Data:** abril/2026.

**Artefatos operacionais implementados (staging + governança):** `docs/staging/STAGING.md`, `docker-compose.staging.yml`, `.env.staging.example`, `docs/governance/DECISAO_MODO_ESTRITO.md`, `docs/governance/CHECKLIST_FISCAL_TEMPLATE_V1.md`, `docs/legal/TERMOS_PRODUTO_V0-INTERNO.md`, `docs/governance/OWNERS_E_RPO.md`, migração `db/migrations/012_wave1_governance_checklist_strict_terms.sql`.

Este documento é **contrato de execução** da Wave 1: engenharia implementa, PO prioriza, comitê aprova gates. Não substitui parecer contábil externo nem promete motor fiscal legislativo completo.

---

# Artefato 1 — Plano de execução da Wave 1 (0–6 semanas)

## 1.1 Confirmação de escopo (fiel ao plano)

**Wave 1 inclui, e somente para esta onda, as entregas:**

| ID | Épico | Inclusão na Wave 1 |
|----|--------|---------------------|
| A.1 | Checklist fiscal obrigatório por tenant/CNPJ | **Sim** |
| A.2 | Política V12 por segmento | **Não** (planejada na **Wave 2** com refinamento) |
| A.3 | Fallback município tomador sob controle | **Sim** |
| A.4 | Termos, limites e copy (“não substitui contador”) | **Sim** |
| A.5 | Runbook operacional | **Sim** |
| F.1 | Logs estruturados + correlation id | **Sim** (extensão/governança sobre o que já existe na API) |
| F.3 | Backup e restore testado (RPO/RTO + evidência em staging) | **Sim** |
| E.2 | Admin interno (operador Exeq) — **mínimo** | **Sim** |

**Fora do escopo da Wave 1 (explícito):** B.2–B.5, C.x, matriz em produção obrigatória, billing SaaS (G.x), LGPD completo (F.4 pode iniciar em paralelo **baixa prioridade** sem bloquear Wave 1), API pública (E.5).

## 1.2 Objetivo da Wave 1 (mensurável)

Reduzir **risco fiscal operacional** (parametrização errada sem rastro), **risco reputacional** (expectativa ilegal sobre o produto), **risco de continuidade** (sem backup/restore comprovado) e **risco de suporte cego** (sem correlação ponta a ponta), **antes** de empurrar matriz fiscal (Wave 2) ou escala comercial.

## 1.3 Detalhamento por entrega

### A.1 — Checklist fiscal obrigatório (por tenant / CNPJ emissores)

**O quê:** modelo de dados + API (ou procedimento operacional mínimo com registro em DB) para um **checklist versionado** respondido antes da “ativação para emissão” do tenant no ambiente assistido.

**Entregas técnicas mínimas sugeridas:**

- Tabela(s): `tenant_fiscal_activation_checklist` (ou nome alinhado ao schema `automacao`): `tenant_id`, `cnpj_emissor` (se multi-CNPJ por tenant), `checklist_version`, `answers_json` (ou colunas normalizadas), `completed_at`, `completed_by_user_id`, `completed_by_role` (contador interno vs cliente), `signature_note` (texto livre curto: “CIAP homologado em …”).
- Flag em tenant: `strict_emission_enabled` (boolean) — quando `true`, **gate** na API ou no contrato com n8n: não prosseguir para nó de emissão real sem registro de checklist completo para aquele CNPJ/ciclo de versão.
- Política: incremento de `checklist_version` invalida conclusão anterior (exige revalidação).

**Dependências:** Produto define itens mínimos do checklist (template v1); **Fiscal** valida redação e itens; Eng implementa; Ops usa no piloto.

---

### A.3 — Fallback município tomador sob controle

**O quê:** qualquer lógica que preencha município do tomador a partir de “prestação” ou default deve ser **explícita**, **auditável** e **desligável por tenant**.

**Entregas técnicas mínimas:**

- Coluna `allow_tomador_municipio_fallback` (default `false` em **novos** tenants; `true` só migração explícita para legados documentados).
- Quando fallback aplicado: persistir `fallback_applied=true`, `fallback_rule_id`, `correlation_id` na solicitação/NF draft.
- Jornada: se fallback e política exigir, exigir confirmação humana (WhatsApp “confirmar incidência em …”) **antes** do envio ao Focus — registrada no mesmo registro de solicitação.

**Dependências:** Eng + n8n (nós IF + gravação); **Fiscal** define em quais segmentos fallback é **proibido** mesmo com flag.

---

### A.4 — Termos, limites e copy (“não substitui contador”)

**O quê:** pacote jurídico/comercial mínimo + textos no fluxo crítico (confirmação pré-emissão, e-mail/onboarding se houver).

**Entregas:**

- Documento jurídico: limites do produto, responsabilidade do contador/cliente sobre parâmetros, uso de provedor Focus, ausência de garantia de alíquota automática correta em todos os municípios.
- Copy curta (≤ 280 caracteres) na confirmação de emissão, com link para termo completo.
- Registro: `terms_version_accepted_at` por tenant/usuário admin (quem liga o tenant).

**Dependências:** **Jurídico** redige/aprova; Produto insere nos fluxos; Eng grava aceite.

---

### A.5 — Runbook operacional

**O quê:** documento único, testado em **staging**, cobrindo: incidente P1, rotação de segredo, rollback de workflow n8n (versão JSON referenciada no Git), restore de DB, quem aciona Focus, comunicação ao cliente piloto.

**Entregas:** Evolução de `EXECUCAO.md` ou `docs/RUNBOOK_OPERACAO_WAVE1.md` + checklist de “go-live piloto”.

**Dependências:** **Ops/SRE** autores; Eng valida comandos; uma **mesa de simulacro** (restore + rollback) antes do fim da Wave 1.

---

### F.1 — Logs estruturados + correlation id (governança Wave 1)

**Estado atual (baseline código):** middleware `correlation-id`, `req.correlationId`, propagação em partes da API (ex.: inbox, auth).

**O quê completar na Wave 1:**

- Padrão único de log JSON: `timestamp`, `level`, `service`, `correlation_id`, `tenant_id` (quando conhecido), `event_code`, `message`, `payload_redacted`.
- Cobrir **todos** os handlers HTTP relevantes à emissão/leitura portal; onde ainda não houver `tenant_id` no log, logar explicitamente `tenant_id: null` + `event_code` de pré-resolução.
- **Contrato com n8n:** header `x-correlation-id` obrigatório nas chamadas API a partir do workflow; documentar no runbook.
- Proibição: logar token JWT, API key Focus, CPF em claro (mascarar).

**Dependências:** Eng; SRE define destino dos logs (stdout agregado / futuro observability).

---

### F.3 — Backup e restore testado

**O quê:** RPO/RTO **declarados por escrito** (ex.: RPO 24h, RTO 4h — valores exemplo; ajustar ao provedor de infra).

**Entregas:**

- Procedimento: backup automatizado PostgreSQL + retenção; teste de **restore completo** em instância staging (evidência: data, executor, resultado).
- Evidência anexada ao runbook (screenshot ou log sanitizado + link interno).

**Dependências:** **SRE/Ops** executam; Eng disponibiliza schema/migrations para validar pós-restore.

---

### E.2 — Admin interno (operador Exeq) — **mínimo**

**O quê:** superfície mínima para operação SaaS sem acesso ao banco cru no dia a dia.

**Funcionalidades mínimas aceitáveis na Wave 1:**

| Função | Comportamento |
|--------|----------------|
| Listar tenants | Paginação, busca por nome/id |
| Suspender / reativar tenant | `suspended_at`, motivo, `operator_id`; em suspenso, API retorna 403 com código estável |
| Health | Versão da API, versão do commit, status DB (ping) |
| Última migração aplicada | Ler `schema_migrations` ou tabela equivalente |
| Reexecutar job (opcional Wave 1 se já existir fila) | Apenas se risco controlado (idempotência documentada) |

**Segurança:** rota protegida por RBAC “platform_admin”; **sem** bypass de RLS para ler dados fiscais de cliente salvo **exceção** auditada (break-glass documentado no runbook).

**Dependências:** Eng + identidade/RBAC existente; Produto define papéis; **Comitê** aprova quem recebe `platform_admin`.

## 1.4 Mapa de dependências entre áreas (real)

```mermaid
flowchart LR
  subgraph Fiscal
    F1[Template checklist v1]
    F2[Regras fallback por segmento]
  end
  subgraph Juridico
    J1[Termos e limites]
  end
  subgraph Produto
    P1[Modo estrito - definicao]
    P2[Copy fluxo critico]
  end
  subgraph Eng
    E1[A.1 A.3 API DB n8n]
    E2[F.1 logs correlacao]
    E3[E.2 admin minimo]
  end
  subgraph SRE_Ops
    S1[F.3 backup restore]
    S2[A.5 runbook simulacro]
  end
  F1 --> P1
  P1 --> E1
  F2 --> E1
  J1 --> P2
  P2 --> E1
  E1 --> S2
  E2 --> S2
  S1 --> S2
  E3 --> S2
```

**Ordem sugerida de sprint dentro da Wave 1:**

1. **Sprint 0 (3–5 dias):** Artefato 3 (decisões baseline) aprovado pelo comitê técnico + **F.3** kickoff + **F.1** padrão de log.  
2. **Sprint 1–2:** **A.1** (modelo + gate) + **E.2** esqueleto.  
3. **Sprint 3:** **A.3** + integração n8n + auditoria.  
4. **Sprint 4:** **A.4** + **A.5** + hardening; **simulacro** F.3 + runbook.

(Ajuste conforme tamanho do time; **F.3** não pode ser “último dia” sem margem.)

---

# Artefato 2 — Backlog inicial priorizado (histórias executáveis)

Histórias derivadas de **A.1, A.2, A.3 e B.1** (conforme plano §9). **Meta de onda:** A.1, A.3, B.1 (estrutura) concentram esforço na **Wave 1**; **A.2** pode ter *spec + flags no DB* na Wave 1 e **go-live** na **Wave 2** (plano §5) — abaixo explícito.

Ordem de prioridade: **P0 governança (A.1) → risco fiscal direto (A.3) → A.2 (especificação / defaults) → fundação matriz B.1 (schema)**.

---

## H-A.1 — Persistência e versionamento do checklist fiscal + modo estrito (A.1)

| Campo | Conteúdo |
|--------|----------|
| **Objetivo** | Garantir evidência auditável de que parâmetros críticos foram conscientemente aceitos antes de emissão em modo assistido rigoroso; centralizar **gate** de emissão. |
| **Critérios de aceite** | (1) Existe registro versionado por `(tenant_id, cnpj_emissor)`; (2) `strict_emission_enabled` persistido por tenant; (3) com `strict_emission_enabled=true`, endpoint/contrato de “emitir” **bloqueia** sem checklist `completed` para a versão ativa do template; (4) novo `checklist_version` invalida estado anterior; (5) logs com `correlation_id` e código estável (`CHECKLIST_INCOMPLETE`, …); (6) migração SQL versionada no repositório; (7) lista **hard block vs warn** Wave 1 documentada (Artefato 3) e refletida nos códigos de erro. |
| **Risco mitigado** | Emissão com cadastro fiscal errado sem rastro de aprovação humana; litígio “o sistema decidiu sozinho”; bypass inconsistente entre API e n8n. |
| **Owner sugerido** | **Produto** (template + default strict); **Fiscal** (itens do checklist); **Eng** (implementação); **Ops** (preenchimento piloto). |

---

## H-A.2 — Política V12 `descricao_competencia_check` por segmento (A.2)

| Campo | Conteúdo |
|--------|----------|
| **Objetivo** | Definir defaults por segmento e governança de `off` / `warn` / `block` sem surpresa em escala. |
| **Critérios de aceite** | (1) Documento de produto: default global para **novos** tenants; regra para segmentos de risco (ex.: `block` obrigatório); (2) colunas ou tabela de “segmento” / `tenant_risk_tier` se ainda não existir, **somente leitura** para n8n via API ou credencial já existente; (3) migração com default seguro compatível com campo já existente (`descricao_competencia_check`); (4) alteração de política gera entrada em **audit log**; (5) **Go-live em produção** de mudança agressiva de default: condicionado a sign-off fiscal (Artefato 4). **Entrega mínima Wave 1:** itens (1)+(3)+(4); n8n/consume pode Wave 2. |
| **Risco mitigado** | Competência × descrição inconsistente em NF autorizada; configuração homogênea inadequada a segmentos sensíveis. |
| **Owner sugerido** | **Produto** + **Fiscal**; **Eng** (persistência + audit); **Ops** (comunicação a pilotos). |

---

## H-A.3 — Fallback município tomador: flag, auditoria e confirmação (A.3)

| Campo | Conteúdo |
|--------|----------|
| **Objetivo** | Impedir uso silencioso de fallback fiscalmente sensível. |
| **Critérios de aceite** | (1) `allow_tomador_municipio_fallback` default seguro; (2) persistência de `fallback_applied` + regra + `correlation_id` na solicitação; (3) se política exigir, bloquear envio Focus até confirmação registrada; (4) n8n atualizado com versão referenciada no Git/script de patch. |
| **Risco mitigado** | Incidência municipal incorreta com NF “autorizada”. |
| **Owner sugerido** | **Fiscal** (política por segmento); **Eng** + **Ops** (fluxo n8n). |

---

## H-B.1 — Modelo de dados: matriz fiscal versionada (estrutura apenas)

| Campo | Conteúdo |
|--------|----------|
| **Objetivo** | Criar base auditável para Wave 2 (resolução), sem ativar “auto-alíquota” em produção sem sign-off. |
| **Critérios de aceite** | (1) Tabelas: cabeçalho de versão (`fiscal_matrix_version`: id, tenant_id, effective_from, effective_to, source, content_hash, created_at, created_by) + linhas (`fiscal_matrix_row`: chaves município, códigos serviço, regime, opcional tipo tomador, alíquota, tributacao_iss, tipo_retencao_iss, metadata); (2) nenhuma leitura obrigatória na emissão Wave 1 salvo feature flag `fiscal_matrix_enforced=false` (default); (3) migração + seeds opcionais só em **dev/staging**; (4) documentação do schema no runbook técnico. |
| **Risco mitigado** | “Matriz na planilha da máquina do estagiário”; impossibilidade de versionar imposto no futuro. |
| **Owner sugerido** | **Eng** (schema); **Fiscal** (validação do modelo de chaves); **Arquiteto** (revisão multi-tenant). |

**Nota de priorização:** H-B.1 pode iniciar no **final** da Wave 1 se capacidade permitir; **não** bloqueia A.1/A.3. Se capacidade for limitada, mover H-B.1 para **primeira semana da Wave 2** mantendo o compromisso “schema pronto antes do motor”.

---

# Artefato 3 — Decisões técnicas baseline (assinatura de arquitetura)

## 3.1 Onde ficam as regras fiscais e o versionamento

| Camada | Conteúdo | Versionamento |
|--------|-----------|---------------|
| **Políticas por tenant** | Flags: modo estrito, fallback tomador, `descricao_competencia_check` (já existente em evolução), suspensão, futuro `fiscal_matrix_enforced` | Colunas `updated_at` + log de auditoria `tenant_policy_audit` (recomendado criar na Wave 1 para **toda** mudança operada por admin interno ou API). |
| **Matriz fiscal (ISS / retenção)** | Apenas dados **declarados pelo contador/cliente** ou importados com rastro — **nunca** “inferência silenciosa da lei municipal completa” | Tabela de **versão** imutável: novas versões são **append**; correção = nova versão com nova vigência. |
| **Motor de cálculo / RTC** | `src/modules/fiscal-engine/` (TypeScript): modos legado vs RTC, trilhas | Release de aplicação + `TenantFiscalPolicy` por tenant; testes automatizados no CI. |
| **Orquestração emissão** | n8n (workflow JSON versionado no Git, import controlado) | Tag Git + `workflow_revision` no payload/metadata da solicitação. |
| **Autoridade de emissão** | Focus API | NT/changelog monitorado (Épico I.2 futuro); não duplicar regra de autorização fora do provedor. |

**Regra de ouro:** qualquer regra que **altere imposto ou incidência** visível na NF deve ter **fonte** (matriz versão, política, ou confirmação humana) persistida junto à solicitação.

## 3.2 Hard block vs warn (baseline Wave 1)

| Tipo | Definição | Exemplos na Wave 1 |
|------|-----------|-------------------|
| **Hard block** | Impede avanço até **resolução** ou **ação humana** registrada; retorno HTTP/API com código estável. | Checklist incompleto com `strict_emission_enabled=true`; tenant `suspended`; fallback aplicado sem confirmação quando política exigir confirmação; credenciais Focus inválidas (erro provedor). |
| **Warn** | Permite prosseguir **mas** persiste aviso e inclui em relatório futuro (Wave 2 C.1). | `descricao_competencia_check=warn` (já conceito existente); logs `WARN` de campos opcionais ausentes. |

**Proibição:** transformar “warn” em “silêncio” na UI de confirmação — usuário deve ver avisos fiscais materialmente relevantes antes de confirmar.

## 3.3 “Modo estrito” (`strict_emission_enabled`)

- **Default recomendado para novos tenants em piloto:** `true` após comitê aprovar template de checklist.  
- **Comportamento:** emissão que passa pela **API de gate** (ou contrato documentado com n8n) **exige** checklist completo na versão ativa; opcionalmente exige `terms_version` aceito.  
- **Não é** “motor fiscal completo”: é **governança de ativação**.  
- **Exceção:** tenant legado em migração pode ficar `false` apenas com **registro escrito** no comitê + prazo de correção.

## 3.4 Evitar divergência entre TypeScript e n8n

| Mecanismo | Descrição |
|-----------|-----------|
| **Fonte de verdade para regra duplicável** | Preferir **uma** implementação: ou API interna (`POST /internal/.../validate`) que o n8n chama, ou biblioteca compartilhada gerada/buildada — **não** copiar colar lógica fiscal complexa em Code node sem teste. |
| **Contrato de payload** | Schema (Zod/OpenAPI) versionado; n8n envia `workflow_revision` + `correlation_id`. |
| **CI** | Teste de smoke que valida JSON do workflow contra lista de nós obrigatórios (já há cultura de scripts patch). |
| **Matriz (Wave 2+)** | n8n **só** envia chaves; **resolução** de alíquota em TS (B.3) com resultado gravado na solicitação — n8n não recalcula ISS divergente. |

## 3.5 Isolamento de tenant (RLS, flags, auditoria)

| Mecanismo | Uso |
|-----------|-----|
| **RLS PostgreSQL** | Sessão com `set_config('app.tenant_id', …)` antes de queries tenant-scoped (padrão já usado em repositórios). **Toda** tabela nova (checklist, matriz, policy_audit) **deve** ter RLS alinhado ao mesmo padrão das migrações existentes. |
| **JWT / headers** | Resolução de tenant só por caminhos validados (middleware existente); **proibido** aceitar `tenant_id` de corpo sem autenticação cruzada. |
| **Admin interno (E.2)** | Ações cross-tenant apenas com papel `platform_admin` + **audit log** (quem, quando, tenant afetado, antes/depois). |
| **Break-glass** | Acesso direto a dados cliente sem impersonation: **proibido** salvo incidente documentado + duas pessoas (four-eyes) se política interna exigir. |

---

# Artefato 4 — Gates de controle (comitê)

## 4.1 O que **BLOQUEIA** avanço de fase

| Gate | Condição | Fase bloqueada |
|------|-----------|----------------|
| **G-BLOCO-01** | Restore de backup **não** executado com sucesso em staging (evidência) | Saída da Wave 1 / entrada em piloto pago |
| **G-BLOCO-02** | Incidente **P1 cross-tenant** não resolvido com RCA | Qualquer expansão de tenant count |
| **G-BLOCO-03** | `strict_emission_enabled` obrigatório no piloto **sem** checklist implementado | Piloto “rigoroso” |
| **G-BLOCO-04** | Matriz fiscal **enforced** em produção sem motor B.3 + testes + sign-off fiscal | Fase 2 → 3 (escala multi-escritório) |
| **G-BLOCO-05** | LGPD mínima (F.4) não atendida para dados pessoais em produção | Comercialização ampla B2B (além piloto assistido) |

## 4.2 O que exige **sign-off de contador** (parceiro fiscal / responsável técnico)

| Item | Momento |
|------|---------|
| **Template checklist v1** e revisões | Antes de `strict=true` em qualquer tenant pagante |
| **Política de fallback** por segmento (ex.: corretora, construção) | Antes de habilitar fallback em produção |
| **Primeira versão publicada** de cada `fiscal_matrix_version` usada com `fiscal_matrix_enforced=true` | Wave 2+ (obrigatório antes de enforcement) |
| **Lista de casos de homologação** (rejeições Focus esperadas vs parâmetro) | Antes de declarar cliente “go-live” |

## 4.3 O que **pode** ir para **produção assistida** (com condicionantes)

- Emissão com **Focus** mantendo **modo estrito** opcional: permitido se **G-BLOCO-01** liberado, runbook aprovado, logs com `correlation_id`, tenant não suspenso, e **A.4** aceito pelo cliente.
- **Warn** em descrição × competência e outros avisos: permitido com registro e comunicação clara ao contador.
- **E.2 mínimo** em uso apenas por pessoal autorizado e auditado.

## 4.4 O que é **terminantemente proibido**

1. **Editar regra fiscal “na mão” em produção** sem versionamento (sem migration, sem commit, sem audit trail): inclui SQL ad-hoc em tabela de matriz/política sem change control.  
2. **Bypass de RLS** “temporário” em produção sem processo de break-glass documentado.  
3. **Logar segredos** (tokens, keys Focus, JWT completo).  
4. **Declarar ao cliente** que o sistema **garante** alíquota/retenção correta em **todos** os municípios sem matriz homologada e assinada.  
5. **Ativar `fiscal_matrix_enforced`** sem B.3 e sem testes de ambiguidade (0 / >1 match).  
6. **Escala self-service** de novos CNPJs sem checklist + termos (quando política Exeq exigir).

---

## Aprovações (registro para anexo de ata)

| Papel | Nome | Data | Assinatura / referência |
|-------|------|------|-------------------------|
| PO / Produto | | | |
| Arquiteto | | | |
| Eng lead | | | |
| Consultor fiscal | | | |
| SRE/Ops | | | |
| Jurídico (A.4) | | | |

---

*Documento derivado de `PLANO_DESENVOLVIMENTO_SAAS.md` §5 (Wave 1) e épicos A, E, F. Revisar ao fechar cada sprint da Wave 1.*
