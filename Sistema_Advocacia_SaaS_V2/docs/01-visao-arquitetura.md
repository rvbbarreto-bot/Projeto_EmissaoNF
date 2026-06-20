# Visão de arquitetura — V2 multi-tenant

## 1. Princípios

1. **Tenant-first:** todo registro operacional carrega `tenant_id`.  
2. **Vertical como configuração:** ramo distinto altera **YAML + prompts + metadata**, não fork profundo do banco.  
3. **Canais como plugins:** Chatwoot hoje; outro canal amanhã — o núcleo fala em `contacts` e IDs externos genéricos.  
4. **Defesa em profundidade:** RLS no Postgres **+** autenticação no app **+** segredos só no servidor (n8n/ backend).

## 2. Modelo C4 (Mermaid)

### C1 — Contexto (diagrama de contexto — Mermaid)

```mermaid
flowchart LR
  subgraph Externos
    U[Lead / cliente\nWhatsApp]
    OAI[OpenAI API]
  end
  subgraph Plataforma_V2
    CW[Chatwoot]
    N8N[n8n]
    DB[(Supabase\nPostgres + RLS)]
    APP[Web App React\nAuth + CRM]
  end
  H[Atendente humano]
  U --> CW
  CW --> N8N
  N8N --> OAI
  N8N --> DB
  APP --> DB
  H --> APP
  H -.-> CW
```

*(Renderizar em [mermaid.live](https://mermaid.live) ou extensão Mermaid no editor.)*

### C2 — Contêineres (lógico)

```mermaid
flowchart TB
  subgraph Cliente
    WA[WhatsApp]
  end
  subgraph Tenant_Cloud
    CW[Chatwoot self-host ou cloud]
    N8N[n8n workers]
    SB[(Supabase PG + Auth + Storage)]
    WEB[SPA React V2]
  end
  subgraph Public_APIs
    OAI[OpenAI]
  end
  WA --> CW
  CW -->|webhook JSON| N8N
  N8N -->|service ou JWT tenant| SB
  WEB -->|user JWT + RLS| SB
  N8N --> OAI
```

## 3. Estratégia multi-tenant

| Abordagem | Uso neste V2 | Observação |
|-----------|--------------|------------|
| **Row-level** (`tenant_id` + RLS) | **Sim** | Melhor custo/margem para SMB; exige disciplina em **todas** as queries |
| Schema por tenant | Opcional enterprise | Custo operacional maior |
| DB por tenant | Opcional regulatório extremo | Isolamento máximo; custo alto |

## 4. Identidade e acesso

- **Usuários internos** (equipe do tenant): Supabase Auth + `tenant_memberships`.  
- **Automação n8n:** preferencialmente **service role** restrita a rede privada + validação de `tenant_id` no payload do webhook **ou** JWT de máquina por tenant.  
- **Eliminação do anti-padrão V1:** front público sem login **não** é compatível com SaaS — ver `docs/05-seguranca-lgpd.md`.

## 5. Unificação da memória IA (recomendação)

Hoje o legado sugere **Postgres externo** (EasyPanel) para memória LangChain. **Alvo:** schema dedicado `automation` no mesmo projeto Supabase, tabelas `conversation_memory` com `tenant_id`, **backup único** e políticas RLS alinhadas.

## 6. Extensibilidade por vertical

- Carregar `config/verticals/base.default.yaml` **merge** `legal.br.yaml` (ou outro).  
- `tenants.settings` (JSONB) guarda overrides (logo, limites, feature flags).  
- Campos específicos de ramo: preferir **`tenant_staff.metadata` JSONB** validado por app até surgir necessidade de colunas fortes.

---

**Próximo documento:** `02-modelo-dados-multitenant.md`
