-- Login portal real: hash de senha opcional em portal.app_user.
-- Usuarios sem password_hash recebem 422 em POST /v1/portal/auth/login.

ALTER TABLE portal.app_user
  ADD COLUMN IF NOT EXISTS password_hash TEXT NULL;

COMMENT ON COLUMN portal.app_user.password_hash IS
  'bcrypt hash ($2a$...). Se NULL, POST /v1/portal/auth/login retorna erro especifico.';
