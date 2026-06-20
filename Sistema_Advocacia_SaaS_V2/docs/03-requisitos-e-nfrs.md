# Requisitos e requisitos não funcionais (NFRs)

## 1. Funcionais (macro)

| ID | Requisito | Prioridade | Notas |
|----|-----------|------------|--------|
| RF-01 | Cadastro de **tenant** com vertical | Must | `tenants.vertical` |
| RF-02 | Convite de usuários ao tenant com **papéis** | Must | `tenant_memberships` |
| RF-03 | CRM: contatos, funil, agendamentos | Must | Paridade V1 |
| RF-04 | Integração WhatsApp via conector suportado | Must | Chatwoot na V2 doc |
| RF-05 | Automação de follow-up com IA **humanizada** | Must | Ver doc 07 |
| RF-06 | Handoff para humano com contexto | Should | Labels + resumo em `contacts` |
| RF-07 | Billing / planos | Could | Fora do SQL V2; integrar gateway |

## 2. Não funcionais

| ID | Categoria | Meta sugerida | Evidência em comitê |
|----|-----------|---------------|---------------------|
| NFR-01 | **Isolamento de dados** | Zero vazamento cross-tenant em testes automatizados | Relatório QA |
| NFR-02 | **Disponibilidade** | 99,5% mensal (ajustar por SLA comercial) | Statuspage + SLO |
| NFR-03 | **Latência p95** resposta IA | < 8s (depende modelo/canal) | APM |
| NFR-04 | **RPO/RTO backup** | Definir por tier | Supabase + runbook |
| NFR-05 | **Auditabilidade** | Log estruturado por `tenant_id` + `correlation_id` | Loki/Datadog |

## 3. QA — matriz mínima (aceite multi-tenant)

1. Criar `tenant_a`, `tenant_b`, usuários `user_a`, `user_b`.  
2. Inserir `contact` em cada tenant.  
3. Autenticar como `user_a` → **não** deve listar contact de B (PostgREST + RLS).  
4. Executar workflow n8n com `tenant_id` de A tentando `UPDATE` de B → **falha** ou 0 linhas.  
5. Teste de regressão: promoção `appointments.status = compareceu` cria `converted_clients` **no tenant correto**.

## 4. Requisito explícito do cliente: IA humanizada

Traduzido em engenharia:

- Camadas de prompt (`prompts/`).  
- Pós-processamento (remoção de markdown, chunking WhatsApp).  
- **Temperature** e **max tokens** por tipo de nó (classificador vs conversa).  
- Avaliação humana periódica em amostra (`n` conversas / semana / tenant).

---

**Relacionado:** `07-ia-humanizacao-e-governanca.md`
