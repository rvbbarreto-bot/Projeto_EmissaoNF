# Automação n8n — diretrizes V2 multi-tenant

Os JSON legados exportam **credenciais por nome** e URLs fixas. Na V2:

## Parâmetros obrigatórios por execução

| Variável | Origem | Uso |
|----------|--------|-----|
| `tenant_id` | Cabeçalho do webhook / conta Chatwoot mapeada | Todas as queries Supabase |
| `tenant_slug` | Opcional — debug | Logs |
| `vertical_key` | `tenants.vertical` ou cache | Montagem do system prompt |

## Supabase

- Preferir **RPC** ou queries filtradas **sempre** com `.eq('tenant_id', $tenant_id)`.
- Credencial n8n: **uma** credencial Supabase por **ambiente** (staging/prod); o isolamento é lógico via `tenant_id`, não via múltiplos projetos Supabase (a menos que plano enterprise exija silo físico).

## Memória de conversa (LangChain)

- Chave de sessão: `tenant_id + ':' + channel_phone` (nunca só telefone).
- Opcional: mover memória para o **mesmo** Postgres do Supabase (schema `automation`) para um único backup/DR — ver `docs/01-visao-arquitetura.md`.

## IA humanizada

- Carregar `prompts/humanized-assistant.base.pt-BR.md` + vertical em runtime (nó *Set* antes do *Agent*).
- Manter nó existente de **quebra de mensagens** para WhatsApp; ajustar limite de caracteres conforme `config/verticals/*.yaml`.

## Versionamento

- Exportar workflows para `n8n/workflows/` com **secrets removidos** (n8n CLI ou export manual + sanitização).
