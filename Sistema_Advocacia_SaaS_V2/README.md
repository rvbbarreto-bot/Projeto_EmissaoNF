# Sistema de Atendimento Inteligente — SaaS Multi-Tenant (V2)

**Versão:** 2.0 (pacote de arquitetura, dados e documentação)  
**Público:** Conselho técnico, investidores e operação — **não substitui** parecer jurídico ou de DPO.

Este diretório é **deliberadamente isolado** do monólito `Projeto_EmissaoNF` e do pacote legado (`Sistema--Advocacia.zip`). Contém a **linha de evolução** para **SaaS multi-tenant**, com **núcleo replicável entre verticais** (ramos distintos) via configuração e extensões, sem acoplar o domínio jurídico ao núcleo de dados.

## O que está entregue

| Área | Local |
|------|--------|
| Sumário executivo (tom investidor) | `docs/00-sumario-executivo-investidores.md` |
| RACI Foundation (2 devs) | `docs/RACI-FOUNDATION-2DEVS.md` |
| Status de desenvolvimento | `docs/STATUS-DESENVOLVIMENTO.md` |
| Arquitetura (C4, limites, multi-tenant) | `docs/01-visao-arquitetura.md` |
| Modelo de dados + RLS | `docs/02-modelo-dados-multitenant.md` + `db/migrations/` |
| **Provisionamento SQL completo (passo a passo)** | `docs/GUIA-SQL-PROVISIONAMENTO-BANCO-V2.md` |
| Requisitos e NFRs | `docs/03-requisitos-e-nfrs.md` |
| Fluxos e diagramas (Mermaid) | `docs/04-fluxos-e-diagramas.md` |
| Segurança / LGPD (quadro de controles) | `docs/05-seguranca-lgpd.md` |
| DevOps / observabilidade | `docs/06-devops-observabilidade.md` |
| IA humanizada + governança | `docs/07-ia-humanizacao-e-governanca.md` + `prompts/` |
| Migração conceitual V1 → V2 | `docs/08-roadmap-migracao-v1-v2.md` |
| Verticais (config declarativa) | `config/verticals/` |
| App Foundation (auth + contacts) | `apps/web-foundation/` |

## Princípios de produto (decisões de arquitetura)

1. **Um inquilino (tenant) = um cliente contratante** do SaaS; dados operacionais **sempre** escopados por `tenant_id`.
2. **Vertical** (`legal`, `health`, …) é **metadado + configuração**, não fork de código monolítico.
3. **Canais** (WhatsApp via Chatwoot, etc.) são **conectores**; o núcleo CRM/atendimento não depende do canal.
4. **IA humanizada**: tom, ritmo e limites definidos em **política de prompt** versionada + revisão humana onde o risco jurídico/clínico exigir.

## Próximos passos de implementação (fora do escopo deste pacote)

- Aplicar migrações em um projeto Supabase **staging** e validar RLS com testes automatizados.
- Publicar **BFF** (API) se o front não puder confiar apenas na anon key com claims de tenant.
- Importar workflows n8n V2 parametrizados por `tenant_id` (ver `docs/01-visao-arquitetura.md`).

---

**Contato interno:** time de consultoria (Engenharia, Requisitos, Arquitetura, DBA, DevOps, QA).  
**Confidencialidade:** uso restrito ao cliente e investidores vinculados ao projeto.
