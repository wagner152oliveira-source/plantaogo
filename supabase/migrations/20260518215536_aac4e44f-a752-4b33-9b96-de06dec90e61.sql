CREATE OR REPLACE FUNCTION public.users_share_any_unit(_viewer_id uuid, _target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_units viewer_units
    JOIN public.user_units target_units
      ON target_units.unit_id = viewer_units.unit_id
    WHERE viewer_units.user_id = _viewer_id
      AND target_units.user_id = _target_user_id
  )
$$;

DROP POLICY IF EXISTS "Users view their own units" ON public.user_units;
CREATE POLICY "Users view their own units"
ON public.user_units
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    public.has_role(auth.uid(), 'gestor'::public.app_role)
    AND unit_id IN (SELECT public.user_unit_ids(auth.uid()))
  )
);

DROP POLICY IF EXISTS "Profile visibility" ON public.profiles;
CREATE POLICY "Profile visibility"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  auth.uid() = id
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    public.has_role(auth.uid(), 'gestor'::public.app_role)
    AND public.users_share_any_unit(auth.uid(), profiles.id)
  )
);