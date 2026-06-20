# Owners operacionais e objetivos de backup (RPO / RTO)

**Uso:** kickoff Wave 1 — preencher nomes; aprovar no comitê.  
**Ligação:** `docs/KICKOFF_WAVE1_EXECUCAO_SAAS.md` (gates F.3, E.2, A.5).

---

## 1. RACI resumido (Wave 1)

| Área | Responsável (R) | Aprovador (A) | Consultado (C) | Informado (I) |
|------|-----------------|---------------|----------------|----------------|
| Modo estrito + checklist | PO | Comitê produto | Fiscal interno | Eng |
| Migrações 012+ | Eng lead | Arquiteto | Ops | PO |
| Staging / backup | SRE/Ops | CTO ou delegate | Eng | Comitê |
| Termos V0 → definitivo | Jurídico | Diretoria / sócio | PO, Comercial | Eng |
| Admin interno E.2 | Eng | Segurança / comitê | Ops | PO |
| n8n / workflows | Eng + Ops | PO (release) | Fiscal | Cliente piloto |

**Preencher:**

| Papel | Nome | E-mail / Slack |
|-------|------|----------------|
| PO | _a preencher_ | |
| Eng lead | _a preencher_ | |
| Arquiteto | _a preencher_ | |
| SRE/Ops | _a preencher_ | |
| Fiscal interno / parceiro | _a preencher_ | |
| Jurídico | _a preencher_ | |
| Segurança / platform_admin | _a preencher_ | |

---

## 2. RPO / RTO (baseline até revisão por infra real)

Valores **iniciais** para **staging** e referência para produção assistida:

| Ambiente | RPO (perda máxima aceitável de dados) | RTO (tempo para voltar operacional) | Evidência |
|----------|----------------------------------------|----------------------------------------|-----------|
| **Staging** | 24 horas (backup diário mínimo) | 4 horas úteis (restore + smoke test) | Registrar data do primeiro restore bem-sucedido no runbook |
| **Produção piloto** | _a definir com provedor de nuvem_ | _a definir_ | Gate G-BLOCO-01 do kickoff |

**Owner da decisão RPO/RTO produção:** _a preencher_ (tipicamente CTO + SRE).

---

## 3. Escalação (incidente)

1. **P3/P4:** Ops abre ticket, Eng em horário comercial.  
2. **P2:** Eng lead + SRE, war room Slack.  
3. **P1 (ex.: vazamento cross-tenant):** congelar deploys, acionar Eng + Arquiteto + jurídico se dados pessoais; RCA em 48h úteis.

---

## 4. Revisão

Atualizar este arquivo quando nomes mudarem ou quando RPO/RTO forem negociados com cloud provider.
