# Modelo de dados multi-tenant

## 1. ER conceitual (Mermaid)

```mermaid
erDiagram
  TENANTS ||--o{ TENANT_MEMBERSHIPS : has
  TENANTS ||--|| TENANT_BRANDING : has
  TENANTS ||--o{ TENANT_BUSINESS_HOURS : defines
  TENANTS ||--o{ TENANT_STAFF : employs
  TENANT_STAFF ||--o{ TENANT_STAFF_HOURS : schedules
  TENANTS ||--o{ CONTACTS : owns
  CONTACTS ||--o| CONVERTED_CLIENTS : promotes_to
  TENANTS ||--o{ APPOINTMENTS : schedules
  TENANT_STAFF ||--o{ APPOINTMENTS : assigned
  CONTACTS ||--o{ APPOINTMENTS : books
  CONVERTED_CLIENTS ||--o{ APPOINTMENTS : books

  TENANTS {
    uuid id PK
    text slug UK
    text legal_name
    vertical_key vertical
    tenant_status status
    jsonb settings
  }

  CONTACTS {
    uuid id PK
    uuid tenant_id FK
    text channel_phone
    funnel_status status
    timestamptz ultima_mensagem
    text external_conversation_id
  }

  APPOINTMENTS {
    uuid id PK
    uuid tenant_id FK
    uuid staff_id FK
    appointment_status status
    timestamptz data_hora_inicio
  }
```

## 2. Mapeamento V1 → V2

| V1 (legado) | V2 |
|-------------|-----|
| *(implícito único escritório)* | `tenants` |
| `office_config` | `tenant_branding` (+ `tenants.legal_name`) |
| `office_hours` | `tenant_business_hours` |
| `advogados` | `tenant_staff` + `metadata` |
| `advogado_hours` | `tenant_staff_hours` |
| `leads_adv` | `contacts` |
| `clientes_adv` | `converted_clients` |
| `agendamentos_adv` | `appointments` |
| `*_chatwoot` | `external_*` |

## 3. View de automação

`v_contact_automation_metrics` expõe `minutos_ultima_mensagem` calculado em **tempo de leitura**, evitando coluna `GENERATED` com `NOW()` (inválida/imprevisível em PostgreSQL).

## 4. RLS (resumo)

- Função `user_tenant_ids()` retorna tenants do `auth.uid()`.  
- Políticas: `tenant_id IN (SELECT user_tenant_ids())` em todas as tabelas operacionais.  
- **Teste de regressão obrigatório:** usuário A nunca lê `contacts` do tenant B.

## 5. JWT opcional

Função `jwt_tenant_id()` documentada para BFFs que injetam claim `tenant_id`. Deve ser **consistente** com `tenant_memberships` para evitar escalonamento horizontal de privilégio.

---

**Arquivos SQL:** `../db/migrations/`
