-- V2 — Migração 004: triggers (staff_hours seed + promoção contact ao comparecer)

BEGIN;

CREATE OR REPLACE FUNCTION public.fn_seed_staff_hours()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO tenant_staff_hours (staff_id, dia) VALUES
    (NEW.id, 'domingo'), (NEW.id, 'segunda'), (NEW.id, 'terca'),
    (NEW.id, 'quarta'), (NEW.id, 'quinta'), (NEW.id, 'sexta'), (NEW.id, 'sabado');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS tr_staff_seed_hours ON tenant_staff;
CREATE TRIGGER tr_staff_seed_hours
  AFTER INSERT ON tenant_staff
  FOR EACH ROW EXECUTE PROCEDURE public.fn_seed_staff_hours();

-- Ao consulta marcada como compareceu: promove contact (funnel) e cria converted_clients
CREATE OR REPLACE FUNCTION public.fn_appointment_on_compareceu()
RETURNS TRIGGER AS $$
DECLARE
  cid UUID;
BEGIN
  cid := COALESCE(NEW.contact_id, (
    SELECT cc.contact_id FROM converted_clients cc
    WHERE cc.id = NEW.converted_id AND cc.tenant_id = NEW.tenant_id
    LIMIT 1
  ));

  IF NEW.status = 'compareceu' AND cid IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO converted_clients (tenant_id, contact_id, data_primeira_visita)
    VALUES (NEW.tenant_id, cid, CURRENT_DATE)
    ON CONFLICT (contact_id) DO NOTHING;

    UPDATE contacts
    SET status = 'compareceu'
    WHERE id = cid AND tenant_id = NEW.tenant_id;
  END IF;

  -- Reversão: saiu de compareceu
  IF TG_OP = 'UPDATE' AND OLD.status = 'compareceu' AND NEW.status <> 'compareceu' THEN
    cid := COALESCE(NEW.contact_id, OLD.contact_id);
    IF cid IS NOT NULL THEN
      DELETE FROM converted_clients
      WHERE contact_id = cid AND tenant_id = NEW.tenant_id;

      UPDATE contacts
      SET status = 'consulta_agendada'
      WHERE id = cid AND tenant_id = NEW.tenant_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS tr_appt_compareceu ON appointments;
CREATE TRIGGER tr_appt_compareceu
  AFTER INSERT OR UPDATE OF status, contact_id, converted_id ON appointments
  FOR EACH ROW EXECUTE PROCEDURE public.fn_appointment_on_compareceu();

COMMIT;
