
-- Fix search_path on set_updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- Revoke execute on SECURITY DEFINER functions from public/authenticated
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
-- has_role still needs to be callable by authenticated for RLS policies (RLS evaluates as definer of policy; actually policies use the function — granting execute to authenticated is fine and required)
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

-- Replace overly-permissive insert policy with explicit checks
DROP POLICY IF EXISTS "Anyone can request access" ON public.access_requests;
CREATE POLICY "Anyone can request access" ON public.access_requests
FOR INSERT TO anon, authenticated
WITH CHECK (
  length(full_name) BETWEEN 2 AND 200
  AND length(email) BETWEEN 5 AND 255
  AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  AND status = 'pendente'
);
