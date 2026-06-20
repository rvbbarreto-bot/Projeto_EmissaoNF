# Plano de desenvolvimento — evolução para SaaS (visão consultor sênior + PO)

**Produto:** plataforma multi-tenant de automação e emissão de NFS-e (WhatsApp/n8n + API + PostgreSQL + provedor Focus).  
**Objetivo do plano:** ordenar **todos os pontos já identificados** (fiscal, técnico, operacional, comercial) em fases executáveis até um **SaaS vendável, governável e escalável**.  
**Data de referência:** abril/2026.

---

## 1. Princípios de produto (não negociáveis para SaaS)

1. **Papel do sistema:** orquestrar, validar e auditar; **não** substituir contador nem prometer “motor fiscal legislativo completo” sem matriz e evidências.
2. **Isolamento e confiança:** cada cliente (tenant/CNPJ) com **dados isolados**, políticas explícitas e **rastro de quem aprovou o quê**.
3. **Emissão:** provedor de NFS-e (Focus hoje) como **autoridade de envio**; produto como **camada de governança + experiência + dados**.
4. **Evolução fiscal:** mudanças (NT, município, RTC) entram por **versionamento** (workflow, matriz, migração), nunca só “editar produção na mão”.
5. **Go-to-market:** **piloto controlado** antes de escala; **checklist e matriz** antes de “muitos CNPJs sem supervisão”.

---

## 2. Estado atual (baseline honesto)

**Já existe (ou em curso):** tenancy com RLS/JWT, fluxo de emissão via n8n, integração Focus, validações de payload, trilha fiscal em parte do motor TS (`fiscal-engine`: legado + RTC declarativo com fallback), V12 **descrição × competência** com `off|warn|block` e persistência de aviso, scripts de patch de workflow, testes unitários em módulos críticos, documentação de execução.

**Lacunas para SaaS:** matriz fiscal versionada e resolução automática **segura**; checklist formal por CNPJ; relatório de auditoria **legível para contador**; governança de fallback e de políticas fiscais; onboarding/provisionamento produtizado; observabilidade e SLAs; modelo de cobrança do próprio SaaS operacional; DR e continuidade; narrativa legal/comercial (LGPD, termos, limites do produto).

---

## 3. Fases do roadmap (macro)

| Fase | Nome | Objetivo de negócio | Saída mensurável |
|------|------|---------------------|------------------|
| **0** | Fundação SaaS | Ambiente, segurança mínima, release previsível | Staging + CI + backup + runbook |
| **1** | Piloto comercial assistido | Primeiros clientes pagantes com risco controlado | Checklist + políticas + relatório mínimo + suporte |
| **2** | Motor de governança fiscal | Reduz dependência de “config na unha” sem mentir sobre legislação | Matriz + motor de resolução + retenção formalizada |
| **3** | Escala multi-escritório | Muitos tenants com custo de suporte sob controle | Self-service parcial, admin, métricas, integrações |
| **4** | Resiliência e portfólio | Menor concentração de risco operacional/fiscal | DR segundo provedor, ERP opcional, roadmap RTC/reforma explícito |

As fases **não bloqueiam releases pequenas** dentro da fase atual; servem para **priorização e comunicação ao comitê**.

---

## 4. Épicos e entregas (detalhamento)

Cada épico lista **entregas**, **critérios de aceite** (estilo PO) e **dependências**.

### Épico A — Governança e ativação do cliente (P0 → SaaS)

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| A.1 | **Checklist fiscal obrigatório** por tenant/CNPJ | Não emite em produção sem checklist “concluído” quando modo estrito estiver ligado; registra usuário, data e versão do formulário | Base para comitê e auditoria |
| A.2 | **Política V12** (`descricao_competencia_check`) por segmento | Novos tenants com default definido por produto; segmentos de risco com `block` configurável | Alinha recomendação do parecer à operação |
| A.3 | **Fallback município tomador** sob controle | Feature por tenant; log + confirmação explícita na jornada; desligável | Mitiga risco fiscal identificado |
| A.4 | **Termos, limites e copy** (“não substitui contador”) | Texto em fluxo crítico + material de vendas alinhado ao jurídico | Reduz risco reputacional e suporte |
| A.5 | **Runbook operacional** (incidente, credenciais, rollback n8n) | On-call sabe restaurar última versão estável de workflow + DB | Continuidade SaaS |

### Épico B — Matriz fiscal e motor de resolução (P1 → diferenciação)

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| B.1 | **Modelo de dados: matriz fiscal versionada** | Chave: município × código serviço (nacional/municipal) × regime × vigência; campos: alíquota, tributação ISS, tipo retenção; **fonte** (manual, import, API) e **hash/versão** | Auditável |
| B.2 | **Importação e validação** (CSV/API) | Schema validado; rejeição com mensagem clara; preview antes de publicar versão | Operação contábil |
| B.3 | **Motor de resolução** | Dado candidato a NF, resolve parâmetros; **0 matches** ou **>1 match** → política `warn` ou `block` + código de motivo | “Cálculo existe e **origem** está comprovada” |
| B.4 | **Regras de retenção** na matriz + testes | Casos aprovados pelo contador em ambiente de homologação viram testes automatizados | Não “adivinhar” sem base |
| B.5 | **Congruência com n8n** | Resolver/emitir usa mesma versão de matriz registrada na solicitação | Evita divergência TS vs fluxo |

### Épico C — Auditoria e transparência fiscal (P1)

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| C.1 | **Relatório por NF emitida** (ou por solicitação) | Inclui: parâmetros efetivos, versão da matriz, checklist, avisos V12, modo fiscal pretendido vs efetivo (`fiscal-engine`), IDs Focus, JSON resumido | Exportável (HTML/PDF) |
| C.2 | **Trilha legível** para não-dev | Glossário de códigos de auditoria; filtro por tenant/data | Suporte e contador |

### Épico D — Fiscal “ampliado” sem overclaim (P2)

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| D.1 | **CNAE × serviço** por tenant | Lista permitida/bloqueada; violação → warn/block configurável | Incremental |
| D.2 | **Sugestão de divergência de regime** (fonte externa se houver) | Nunca sobrescreve cadastro; exige confirmação explícita | Reduz erro de tenant |
| D.3 | **Roadmap RTC/reforma** | Feature flags documentadas; data de corte e `force_legacy` testados por release | Alinhado a `tenant-fiscal-policy` |

### Épico E — Plataforma multi-tenant SaaS (técnico)

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| E.1 | **Provisionamento de tenant** | Fluxo: criar tenant, aplicar migrações, políticas default, convite de usuário | Base de self-service |
| E.2 | **Admin interno** (operador Exeq) | Suspender tenant, ver health, reexecutar job, ver última migração | Operação SaaS |
| E.3 | **Feature flags** por tenant | Matriz, V12 strict, fallback tomador, RTC — toggles persistidos e auditados | Reduz risco de release |
| E.4 | **RLS + testes de integração** em CI opcional | Pipeline com `DATABASE_URL` em branch/staging; bloqueio de regressão cross-tenant | Já identificado no projeto |
| E.5 | **API pública versionada** (se exposta além do n8n) | Versionamento `/v1`, rate limit, autenticação, documentação OpenAPI | Crescimento integrações |

### Épico F — Observabilidade, SRE e segurança

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| F.1 | **Logs estruturados + correlation id** | Rastrear solicitação ponta a ponta (WhatsApp → NF) | Debug e SLA |
| F.2 | **Métricas mínimas** | Taxa de sucesso/rejeição Focus, latência, filas n8n | Dashboard |
| F.3 | **Backup e restore testado** | RPO/RPO definidos; restore documentado em staging | SaaS sério |
| F.4 | **LGPD** | DPA, registro de tratamento, base legal, exclusão/anonomização por processo | B2B Brasil |
| F.5 | **Gestão de segredos** | Sem segredo em repo; rotação documentada | Auditoria |

### Épico G — Negócio SaaS (cobrança do produto)

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| G.1 | **Planos e limites** (NFs/mês, tenants, usuários) | Enforcement no backend; UI ou API de uso | Evita abuso |
| G.2 | **Faturamento** (cartão/boleto/PIX conforme estratégia) | Integração com adquirente; NF de serviço Exeq para cliente | Usa ou estende `billing-core` existente |
| G.3 | **Onboarding pago** | Checkout ou contrato → provisionamento automático ou fila | Time de CS aliviado |

### Épico H — Experiência e suporte em escala

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| H.1 | **Portal do cliente** (status NF, downloads, parâmetros somente leitura onde couber) | Tomador/contador enxerga histórico sem acessar n8n | Reduz ticket |
| H.2 | **Base de conhecimento** | Erros Focus mapeados para ações (parametrização vs bug) | Custo suporte |
| H.3 | **Níveis de permissão** | Admin escritório vs operador vs somente leitura | SaaS B2B |

### Épico I — Continuidade e provedor

| ID | Entrega | Critérios de aceite | Notas |
|----|---------|---------------------|--------|
| I.1 | **DR / segundo provedor** (faseada) | Plano de continuidade; não vendido como “substitui matriz fiscal” | P2-4 do parecer |
| I.2 | **Contrato técnico com Focus** (SLA, changelog NT) | Owner de relacionamento; alerta de breaking changes | Risco R2 |

---

## 5. Sequência recomendada (waves)

**Wave 1 (0–6 semanas):** A.1, A.3, A.4, A.5, F.1, F.3, E.2 mínimo.  
**Wave 2 (6–14 semanas):** B.1–B.3, C.1, A.2 refinado, integração n8n ↔ matriz (B.5).  
**Wave 3 (14–24 semanas):** B.4, C.2, D.1, E.1, E.3, H.1 esqueleto, G.1.  
**Wave 4 (24+ semanas):** G.2–G.3, E.5 se necessário, D.2, I.1, escala H.2–H.3.

Ajuste semanas ao tamanho do time; a **ordem** preserva: **governança antes de matriz**, **matriz antes de self-service agressivo**.

---

## 6. Métricas de sucesso (PO / comitê)

| Métrica | Alvo (exemplo) |
|---------|----------------|
| % emissões com checklist completo (modo estrito) | 100% em produção assistida |
| % NFs com relatório de auditoria gerado | ≥ 95% |
| Tempo médio de ativação de novo CNPJ (com contador) | Redução trimestral |
| Taxa de rejeição Focus por “parametrização” vs “sistema” | Baseline + meta de redução |
| Incidentes P1 cross-tenant | 0 tolerância |
| NPS interno contadores (piloto) | Coletar a partir da Wave 2 |

---

## 7. Riscos de programa e mitigação

| Risco | Mitigação |
|-------|-----------|
| Time subestima fiscal e shipa matriz incompleta | Gate de “contador sign-off” por versão de matriz; não prometer auto-100% |
| n8n vira gargalo de qualidade | Padrão de sub-workflows, code review de JSON, scripts de patch versionados |
| Escopo “SaaS” dilui foco | Manter **Épicos A–C** como núcleo até comitê aprovar escala |
| Dependência única Focus | Épico I em paralelo baixa prioridade até C estável |

---

## 8. Artefatos já existentes no repositório (alinhamento)

- `docs/COMITE_EMISSAO_NF_PARECER_E_ANEXO.md` — parecer curto + matriz R1–R10.  
- `docs/PARECER_COMPARATIVO_MOTOR_FISCAL.md` — arquitetura híbrida + backlog P0–P2.  
- `docs/PARECER_COMPARATIVO_MOTOR_FISCAL_PRINT.html` — exportação PDF.  
- `EXECUCAO.md` — operação (evoluir para Épico A.5 / F).

---

## 9. Próximo passo imediato (1 sprint)

1. **Backlog priorizado** no quadro (Jira/Linear): copiar tabelas A.1–A.3 e B.1 como primeiras histórias.  
2. **Definição de “modo estrito”** em produto: o que bloqueia emissão vs apenas alerta.  
3. **Owner** por épico: Fiscal (contador parceiro), Eng, Ops, Comercial/Jurídico para A.4 e F.4.

---

*Plano vivo: revisar após cada release maior ou mudança normativa (DPS/NT/RTC).*
