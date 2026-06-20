# Sumário executivo — Plataforma de atendimento inteligente multi-tenant (V2)

**Confidencial — preparado para comitê de investimento e diretoria técnica**  
**Data de referência:** abril/2026

---

## 1. Tese de produto

A empresa está evoluindo de um **sistema mono-escritório** (CRM + automações WhatsApp + IA) para uma **plataforma SaaS multi-tenant**, apta a atender **vários clientes contratantes** com **isolamento forte de dados** e **configuração por vertical** (ex.: jurídico hoje; saúde ou outros setores regulados amanhã, mediante compliance).

O pacote **V2** em `Sistema_Advocacia_SaaS_V2/` consolida **arquitetura alvo**, **modelo de dados**, **políticas de segurança (RLS)**, **diretrizes de IA humanizada** e **documentação executiva** — baseline para desenvolvimento incremental sem misturar com o legado.

---

## 2. O que muda do ponto de vista do investidor

| Dimensão | Legado (V1) | Alvo (V2) |
|----------|-------------|-----------|
| **Mercado endereçável** | Um escritório | N escritórios / clínicas / operações BPO |
| **Barreira técnica** | Baixa (fork por cliente) | Alta positiva (multi-tenant + RLS + governança) |
| **Risco regulatório** | Concentrado no operador | Exige produto: consentimento, retenção, trilha de auditoria por tenant |
| **Margem** | Serviço custom | Software + uso (seat/consumo) escalável |

---

## 3. Estado de maturidade deste entregável

- **Entregue:** desenho de dados, migrações SQL, política de isolamento, documentação de fluxos, DevOps/observabilidade em nível de requisito, prompts de IA humanizada em camadas (base + vertical).
- **Não entregue neste pacote (esperado nas próximas sprints):** aplicação React completa V2, import sanitizado dos JSON n8n, testes automatizados de RLS em CI, billing (Stripe etc.).

**Conclusão para comitê:** trata-se de **fundação arquitetural aprovável para capex de engenharia**; não representa ainda **GA (Generally Available)** do SaaS.

---

## 4. Principais riscos (transparência)

1. **Complexidade operacional:** automações n8n + Chatwoot + OpenAI exigem **observabilidade** e **runbooks** por tenant.  
2. **LGPD / vertical regulado:** saúde e outros ramos exigem **workstream jurídico** paralelo ao técnico.  
3. **Dependência de canais:** políticas Meta/WhatsApp impactam **unit economics** e continuidade.

---

## 5. Recomendação

**Aprovar fase “Foundation”** (aplicar migrações em staging, implementar auth + membership, portar workflows com `tenant_id`, QA de isolamento) **antes** de comercialização ampla multi-tenant.

---

*Documento elaborado em tom consultivo; decisões finais competem ao cliente e aos seus assessores.*
