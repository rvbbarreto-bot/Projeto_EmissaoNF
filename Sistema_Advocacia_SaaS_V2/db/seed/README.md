# Seeds

1. `pilot_foundation.sql` — dados mínimos do tenant `escritorio-piloto` (executar primeiro).  
2. Criar usuário em **Supabase Auth** (e-mail/senha de teste).  
3. `pilot_membership.sql` — substituir `ONLY_AUTH_USER_UUID` pelo UUID do passo 2 e executar.

Sem o passo 3, o app autentica mas a lista `contacts` fica vazia por RLS.
