
-- Enums
CREATE TYPE public.collaborator_status AS ENUM ('sem_login','solicitado','ativo');
CREATE TYPE public.shift_status AS ENUM ('ativo','cancelado');

-- Helper: normalize CPF
CREATE OR REPLACE FUNCTION public.normalize_cpf(_cpf text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(coalesce(_cpf,''), '[^0-9]', '', 'g');
$$;

-- Collaborators
CREATE TABLE public.collaborators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cpf text NOT NULL UNIQUE,
  full_name text NOT NULL,
  category public.user_category,
  council text,
  council_number text,
  specialty text,
  phone text,
  email text,
  unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
  user_id uuid UNIQUE,
  status public.collaborator_status NOT NULL DEFAULT 'sem_login',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collaborators_cpf_len CHECK (length(cpf) = 11)
);

CREATE INDEX idx_collaborators_unit ON public.collaborators(unit_id);
CREATE INDEX idx_collaborators_user ON public.collaborators(user_id);

CREATE TRIGGER trg_collaborators_updated
BEFORE UPDATE ON public.collaborators
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.collaborators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage collaborators"
ON public.collaborators FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Gestores manage own unit collaborators"
ON public.collaborators FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'gestor')
  AND unit_id IS NOT NULL
  AND unit_id IN (SELECT public.user_unit_ids(auth.uid()))
)
WITH CHECK (
  public.has_role(auth.uid(), 'gestor')
  AND unit_id IS NOT NULL
  AND unit_id IN (SELECT public.user_unit_ids(auth.uid()))
);

CREATE POLICY "Users view their collaborator"
ON public.collaborators FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Shifts
CREATE TABLE public.shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collaborator_id uuid NOT NULL REFERENCES public.collaborators(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE RESTRICT,
  sector text NOT NULL,
  shift_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  shift_type text NOT NULL,
  notes text,
  status public.shift_status NOT NULL DEFAULT 'ativo',
  cancel_reason text,
  source text NOT NULL DEFAULT 'manual',
  import_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shifts_source_chk CHECK (source IN ('manual','planilha')),
  CONSTRAINT shifts_unique UNIQUE (collaborator_id, unit_id, shift_date, start_time, end_time)
);

CREATE INDEX idx_shifts_collab_date ON public.shifts(collaborator_id, shift_date);
CREATE INDEX idx_shifts_unit_date ON public.shifts(unit_id, shift_date);

CREATE TRIGGER trg_shifts_updated
BEFORE UPDATE ON public.shifts
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage shifts"
ON public.shifts FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Gestores manage own unit shifts"
ON public.shifts FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'gestor')
  AND unit_id IN (SELECT public.user_unit_ids(auth.uid()))
)
WITH CHECK (
  public.has_role(auth.uid(), 'gestor')
  AND unit_id IN (SELECT public.user_unit_ids(auth.uid()))
);

CREATE POLICY "Profissional views own shifts"
ON public.shifts FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = shifts.collaborator_id AND c.user_id = auth.uid()
  )
);

-- Shift imports
CREATE TABLE public.shift_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  total_rows int NOT NULL DEFAULT 0,
  valid_rows int NOT NULL DEFAULT 0,
  error_rows int NOT NULL DEFAULT 0,
  unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
  created_by uuid,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shift_imports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage imports"
ON public.shift_imports FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Gestores manage own unit imports"
ON public.shift_imports FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'gestor')
  AND unit_id IN (SELECT public.user_unit_ids(auth.uid()))
)
WITH CHECK (
  public.has_role(auth.uid(), 'gestor')
  AND unit_id IN (SELECT public.user_unit_ids(auth.uid()))
);

-- Update handle_new_user to auto-link collaborator by CPF
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  user_count INT;
  v_cpf text;
BEGIN
  v_cpf := public.normalize_cpf(NEW.raw_user_meta_data->>'cpf');

  INSERT INTO public.profiles (id, full_name, cpf, category, specialty, council, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NULLIF(v_cpf,''),
    NULLIF(NEW.raw_user_meta_data->>'category','')::public.user_category,
    NEW.raw_user_meta_data->>'specialty',
    NEW.raw_user_meta_data->>'council',
    NEW.raw_user_meta_data->>'phone'
  );

  SELECT COUNT(*) INTO user_count FROM public.user_roles;
  IF user_count = 0 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, COALESCE(NULLIF(NEW.raw_user_meta_data->>'role','')::public.app_role, 'profissional'));
  END IF;

  -- Auto-link existing collaborator by CPF
  IF v_cpf IS NOT NULL AND length(v_cpf) = 11 THEN
    UPDATE public.collaborators
    SET user_id = NEW.id,
        status = 'ativo',
        email = COALESCE(email, NEW.email)
    WHERE cpf = v_cpf AND user_id IS NULL;
  END IF;

  RETURN NEW;
END;
$function$;
