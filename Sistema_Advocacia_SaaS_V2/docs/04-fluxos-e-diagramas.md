# Fluxos operacionais e diagramas

## 1. Fluxo principal — mensagem inbound (WhatsApp)

```mermaid
flowchart TD
  A[Lead envia mensagem WhatsApp] --> B[Chatwoot recebe]
  B --> C{Webhook n8n\nautenticado?}
  C -->|Não| Z[Rejeitar 401]
  C -->|Sim| D[Resolver tenant_id\nconta/inbox mapping]
  D --> E[Upsert contact\npor channel_phone + tenant]
  E --> F[Carregar contexto:\nvertical YAML + prompts]
  F --> G[Agente IA\n+ políticas]
  G --> H{Confiança /\nescopo permitido?}
  H -->|Encaminhar humano| I[Etiqueta + fila Chatwoot]
  H -->|Responder| J[Quebra de mensagens\nanti-bloco WhatsApp]
  J --> K[Envio resposta Chatwoot]
  I --> L[Atualiza resumo /\nstatus em contacts]
  K --> L
```

## 2. Sequência — primeira mensagem (simplificado)

```mermaid
sequenceDiagram
  participant L as Lead
  participant WA as WhatsApp
  participant CW as Chatwoot
  participant N as n8n
  participant DB as Supabase
  participant AI as OpenAI

  L->>WA: texto
  WA->>CW: evento
  CW->>N: webhook JSON
  N->>DB: upsert contact (tenant_id)
  N->>AI: completion + system prompts
  AI-->>N: texto resposta
  N->>N: humanização / chunk
  N->>CW: API mensagem
  CW->>WA: entrega
```

## 3. Funil CRM (estados)

```mermaid
stateDiagram-v2
  [*] --> novo_contato
  novo_contato --> conversando
  conversando --> consulta_agendada
  consulta_agendada --> compareceu
  consulta_agendada --> follow_up
  follow_up --> fechado
  follow_up --> perdido
  conversando --> perdido
  compareceu --> conversando : reabertura comercial
```

## 4. Promoção lead → cliente (regra de negócio)

```mermaid
flowchart LR
  subgraph Antes
    CT[contact\nstatus livre]
    AP[appointment]
  end
  AP -->|status = compareceu| TR[Trigger DB]
  TR --> CC[converted_clients]
  TR --> CT2[contact.status = compareceu]
```

## 5. Onboarding de novo tenant (operacional)

```mermaid
flowchart TD
  S[Vendas / CS] --> T[Criar tenant + slug]
  T --> B[Branding + horários]
  B --> M[Mapear Chatwoot account/inbox → tenant_id]
  M --> W[Importar workflows n8n parametrizados]
  W --> Q[QA isolamento]
  Q --> GO[Go-live]
```

---

**Diagramas:** formato Mermaid para versionamento em Git e revisão em PR.
