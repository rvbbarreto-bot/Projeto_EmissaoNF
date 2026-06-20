-- Vincular usuário Auth ao tenant piloto (obrigatório para RLS no app).
-- 1) Crie o usuário em Authentication (ou pelo signup do app).
-- 2) Copie o UUID de auth.users.
-- 3) Substitua abaixo ONLY_AUTH_USER_UUID e execute.

INSERT INTO tenant_memberships (tenant_id, user_id, role)
SELECT t.id, 'ONLY_AUTH_USER_UUID'::uuid, 'owner'
FROM tenants t
WHERE t.slug = 'escritorio-piloto'
ON CONFLICT (tenant_id, user_id) DO UPDATE SET role = EXCLUDED.role;
