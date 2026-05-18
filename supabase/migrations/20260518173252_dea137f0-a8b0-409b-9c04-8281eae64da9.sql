
-- user_units (many-to-many)
CREATE TABLE IF NOT EXISTS public.user_units (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, unit_id)
);
ALTER TABLE public.user_units ENABLE ROW LEVEL SECURITY;

-- helper to check if user is gestor of a specific unit
CREATE OR REPLACE FUNCTION public.is_unit_admin(_user_id uuid, _unit_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.user_units uu ON uu.user_id = ur.user_id
    WHERE ur.user_id = _user_id AND ur.role = 'gestor' AND uu.unit_id = _unit_id
  )
$$;

-- helper: list of unit_ids a user can manage as gestor
CREATE OR REPLACE FUNCTION public.user_unit_ids(_user_id uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT unit_id FROM public.user_units WHERE user_id = _user_id
$$;

-- user_units RLS
CREATE POLICY "Admins manage user_units" ON public.user_units FOR ALL TO authenticated
USING (has_role(auth.uid(),'admin'))
WITH CHECK (has_role(auth.uid(),'admin'));

CREATE POLICY "Users view their own units" ON public.user_units FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(),'admin')
  OR EXISTS(SELECT 1 FROM public.user_units mine WHERE mine.user_id = auth.uid()
            AND public.has_role(auth.uid(),'gestor') AND mine.unit_id = user_units.unit_id));

-- audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_name TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id UUID,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_unit ON public.audit_logs(unit_id);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view all audit" ON public.audit_logs FOR SELECT TO authenticated
USING (has_role(auth.uid(),'admin'));

CREATE POLICY "Gestores view own unit audit" ON public.audit_logs FOR SELECT TO authenticated
USING (has_role(auth.uid(),'gestor') AND unit_id IS NOT NULL
       AND unit_id IN (SELECT public.user_unit_ids(auth.uid())));

-- Tighten access_requests visibility: gestor sees only own unit
DROP POLICY IF EXISTS "Admins/Gestores view requests" ON public.access_requests;
DROP POLICY IF EXISTS "Admins/Gestores update requests" ON public.access_requests;

CREATE POLICY "Admins view all requests" ON public.access_requests FOR SELECT TO authenticated
USING (has_role(auth.uid(),'admin'));
CREATE POLICY "Gestores view own unit requests" ON public.access_requests FOR SELECT TO authenticated
USING (has_role(auth.uid(),'gestor') AND unit_id IS NOT NULL
       AND unit_id IN (SELECT public.user_unit_ids(auth.uid())));
CREATE POLICY "Admins update requests" ON public.access_requests FOR UPDATE TO authenticated
USING (has_role(auth.uid(),'admin'));
CREATE POLICY "Gestores update own unit requests" ON public.access_requests FOR UPDATE TO authenticated
USING (has_role(auth.uid(),'gestor') AND unit_id IS NOT NULL
       AND unit_id IN (SELECT public.user_unit_ids(auth.uid())));

-- Profiles: gestor can view profiles in their units
DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
CREATE POLICY "Profile visibility" ON public.profiles FOR SELECT TO authenticated
USING (
  auth.uid() = id
  OR has_role(auth.uid(),'admin')
  OR (has_role(auth.uid(),'gestor') AND EXISTS (
      SELECT 1 FROM public.user_units uu
      WHERE uu.user_id = profiles.id
      AND uu.unit_id IN (SELECT public.user_unit_ids(auth.uid()))
  ))
);
