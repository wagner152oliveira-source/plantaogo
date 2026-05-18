CREATE TYPE public.protocol_status AS ENUM ('rascunho', 'em_revisao', 'publicado', 'inativo');

CREATE TABLE public.clinical_protocol_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.clinical_medications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  generic_name text NOT NULL,
  synonyms text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.access_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  includes_premium boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.user_access_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.access_plans(id) ON DELETE RESTRICT,
  active boolean NOT NULL DEFAULT true,
  valid_until timestamptz,
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, plan_id)
);

CREATE TABLE public.clinical_protocols (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.clinical_protocol_categories(id) ON DELETE RESTRICT,
  unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
  title text NOT NULL,
  clinical_situation text NOT NULL DEFAULT '',
  indication text NOT NULL DEFAULT '',
  quick_summary text NOT NULL DEFAULT '',
  suggested_prescription text NOT NULL DEFAULT '',
  dose text NOT NULL DEFAULT '',
  administration_route text NOT NULL DEFAULT '',
  frequency text NOT NULL DEFAULT '',
  duration text NOT NULL DEFAULT '',
  adjustments text NOT NULL DEFAULT '',
  contraindications text NOT NULL DEFAULT '',
  safety_alerts text NOT NULL DEFAULT '',
  observations text NOT NULL DEFAULT '',
  references_text text NOT NULL DEFAULT '',
  cid_codes text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  medication_terms text[] NOT NULL DEFAULT '{}',
  is_premium boolean NOT NULL DEFAULT false,
  status public.protocol_status NOT NULL DEFAULT 'rascunho',
  last_reviewed_at date,
  reviewed_by_name text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  published_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at timestamptz,
  access_count integer NOT NULL DEFAULT 0,
  change_reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.clinical_protocol_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol_id uuid NOT NULL REFERENCES public.clinical_protocols(id) ON DELETE CASCADE,
  version_number integer NOT NULL,
  snapshot jsonb NOT NULL,
  change_reason text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (protocol_id, version_number)
);

CREATE TABLE public.clinical_protocol_favorites (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  protocol_id uuid NOT NULL REFERENCES public.clinical_protocols(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, protocol_id)
);

CREATE TABLE public.clinical_protocol_access_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol_id uuid NOT NULL REFERENCES public.clinical_protocols(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  accessed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX clinical_protocols_category_idx ON public.clinical_protocols(category_id);
CREATE INDEX clinical_protocols_status_idx ON public.clinical_protocols(status);
CREATE INDEX clinical_protocols_unit_idx ON public.clinical_protocols(unit_id);
CREATE INDEX clinical_protocols_access_count_idx ON public.clinical_protocols(access_count DESC);
CREATE INDEX clinical_protocol_versions_protocol_idx ON public.clinical_protocol_versions(protocol_id, version_number DESC);
CREATE INDEX clinical_protocol_access_events_protocol_idx ON public.clinical_protocol_access_events(protocol_id, accessed_at DESC);

CREATE TRIGGER clinical_protocol_categories_set_updated_at
  BEFORE UPDATE ON public.clinical_protocol_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER clinical_medications_set_updated_at
  BEFORE UPDATE ON public.clinical_medications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER access_plans_set_updated_at
  BEFORE UPDATE ON public.access_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER user_access_plans_set_updated_at
  BEFORE UPDATE ON public.user_access_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER clinical_protocols_set_updated_at
  BEFORE UPDATE ON public.clinical_protocols
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.user_has_premium_access(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_access_plans uap
    JOIN public.access_plans ap ON ap.id = uap.plan_id
    WHERE uap.user_id = _user_id
      AND uap.active = true
      AND ap.active = true
      AND ap.includes_premium = true
      AND (uap.valid_until IS NULL OR uap.valid_until > now())
  );
$$;

CREATE OR REPLACE FUNCTION public.capture_clinical_protocol_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_version integer;
  actor_id uuid;
  action_name text;
BEGIN
  IF TG_OP = 'UPDATE'
     AND (to_jsonb(NEW) - 'access_count' - 'updated_at') = (to_jsonb(OLD) - 'access_count' - 'updated_at') THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(MAX(version_number), 0) + 1
    INTO next_version
    FROM public.clinical_protocol_versions
   WHERE protocol_id = NEW.id;

  actor_id := COALESCE(NEW.updated_by, NEW.created_by, NEW.published_by);

  INSERT INTO public.clinical_protocol_versions (
    protocol_id,
    version_number,
    snapshot,
    change_reason,
    created_by
  )
  VALUES (
    NEW.id,
    next_version,
    to_jsonb(NEW),
    COALESCE(NULLIF(NEW.change_reason, ''), CASE WHEN TG_OP = 'INSERT' THEN 'Criação do protocolo' ELSE 'Alteração do protocolo' END),
    actor_id
  );

  action_name := CASE
    WHEN TG_OP = 'INSERT' THEN 'clinical_protocol.created'
    WHEN OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'publicado' THEN 'clinical_protocol.published'
    ELSE 'clinical_protocol.updated'
  END;

  INSERT INTO public.audit_logs (actor_id, action, entity, entity_id, unit_id, details)
  VALUES (
    actor_id,
    action_name,
    'clinical_protocol',
    NEW.id,
    NEW.unit_id,
    jsonb_build_object(
      'title', NEW.title,
      'status', NEW.status,
      'version', next_version,
      'reason', COALESCE(NULLIF(NEW.change_reason, ''), 'Sem motivo informado')
    )
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER clinical_protocols_capture_version
  AFTER INSERT OR UPDATE ON public.clinical_protocols
  FOR EACH ROW EXECUTE FUNCTION public.capture_clinical_protocol_version();

CREATE OR REPLACE FUNCTION public.increment_protocol_access(_protocol_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.clinical_protocols
     SET access_count = access_count + 1
   WHERE id = _protocol_id
     AND status = 'publicado';

  INSERT INTO public.clinical_protocol_access_events (protocol_id, user_id)
  VALUES (_protocol_id, auth.uid());
END;
$$;

ALTER TABLE public.clinical_protocol_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_access_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_protocols ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_protocol_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_protocol_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_protocol_access_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated view protocol categories"
  ON public.clinical_protocol_categories FOR SELECT TO authenticated
  USING (active = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage protocol categories"
  ON public.clinical_protocol_categories FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated view medications"
  ON public.clinical_medications FOR SELECT TO authenticated
  USING (active = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins and gestores manage medications"
  ON public.clinical_medications FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gestor'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gestor'));

CREATE POLICY "Authenticated view active plans"
  ON public.access_plans FOR SELECT TO authenticated
  USING (active = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage access plans"
  ON public.access_plans FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users view own access plans"
  ON public.user_access_plans FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage user access plans"
  ON public.user_access_plans FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated view published protocols"
  ON public.clinical_protocols FOR SELECT TO authenticated
  USING (
    status = 'publicado'
    OR public.has_role(auth.uid(), 'admin')
    OR (
      public.has_role(auth.uid(), 'gestor')
      AND (unit_id IS NULL OR unit_id IN (SELECT public.user_unit_ids(auth.uid())))
    )
  );

CREATE POLICY "Admins manage protocols"
  ON public.clinical_protocols FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Gestores manage own unit protocols"
  ON public.clinical_protocols FOR ALL TO authenticated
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

CREATE POLICY "Authenticated view permitted protocol versions"
  ON public.clinical_protocol_versions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.clinical_protocols p
      WHERE p.id = protocol_id
        AND (
          p.status = 'publicado'
          OR public.has_role(auth.uid(), 'admin')
          OR (
            public.has_role(auth.uid(), 'gestor')
            AND (p.unit_id IS NULL OR p.unit_id IN (SELECT public.user_unit_ids(auth.uid())))
          )
        )
    )
  );

CREATE POLICY "Users manage own favorites"
  ON public.clinical_protocol_favorites FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins view access events"
  ON public.clinical_protocol_access_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.clinical_protocol_categories (slug, name, sort_order)
VALUES
  ('emergencias-clinicas', 'Emergências clínicas', 10),
  ('emergencias-traumaticas', 'Emergências traumáticas', 20),
  ('pediatria', 'Pediatria', 30),
  ('obstetricia', 'Obstetrícia', 40),
  ('cardiologia', 'Cardiologia', 50),
  ('neurologia', 'Neurologia', 60),
  ('infectologia', 'Infectologia', 70),
  ('dor-analgesia', 'Dor e analgesia', 80),
  ('sedacao', 'Sedação', 90),
  ('antibioticos', 'Antibióticos', 100),
  ('medicamentos-emergencia', 'Medicamentos de emergência', 110),
  ('procedimentos', 'Procedimentos', 120),
  ('protocolos-institucionais', 'Protocolos institucionais', 130)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.access_plans (slug, name, description, includes_premium)
VALUES
  ('gratuito', 'Gratuito', 'Consulta aos conteúdos publicados gratuitos.', false),
  ('premium', 'Premium', 'Consulta aos conteúdos premium publicados.', true)
ON CONFLICT (slug) DO NOTHING;
