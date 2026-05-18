
CREATE TABLE public.unit_sectors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX unit_sectors_unit_name_uidx
  ON public.unit_sectors(unit_id, lower(name));

CREATE INDEX unit_sectors_unit_active_idx
  ON public.unit_sectors(unit_id, active);

ALTER TABLE public.unit_sectors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated view active sectors"
  ON public.unit_sectors FOR SELECT
  TO authenticated
  USING (active = true OR has_role(auth.uid(), 'admin'::app_role)
         OR (has_role(auth.uid(), 'gestor'::app_role)
             AND unit_id IN (SELECT user_unit_ids(auth.uid()))));

CREATE POLICY "Admins manage sectors"
  ON public.unit_sectors FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Gestores manage own unit sectors"
  ON public.unit_sectors FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'gestor'::app_role)
         AND unit_id IN (SELECT user_unit_ids(auth.uid())))
  WITH CHECK (has_role(auth.uid(), 'gestor'::app_role)
              AND unit_id IN (SELECT user_unit_ids(auth.uid())));

CREATE TRIGGER unit_sectors_set_updated_at
  BEFORE UPDATE ON public.unit_sectors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent deleting a sector that already has shifts linked (by name within the same unit)
CREATE OR REPLACE FUNCTION public.prevent_sector_delete_with_shifts()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  c integer;
BEGIN
  SELECT count(*) INTO c
  FROM public.shifts
  WHERE unit_id = OLD.unit_id
    AND lower(sector) = lower(OLD.name);
  IF c > 0 THEN
    RAISE EXCEPTION 'Não é possível excluir: existem % plantão(ões) vinculados a este setor.', c;
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER unit_sectors_block_delete_with_shifts
  BEFORE DELETE ON public.unit_sectors
  FOR EACH ROW EXECUTE FUNCTION public.prevent_sector_delete_with_shifts();
