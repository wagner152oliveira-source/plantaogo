-- Create a SECURITY DEFINER function that anon can call to list active units.
-- This bypasses the RLS policy that calls has_role (which anon can't execute).
CREATE OR REPLACE FUNCTION public.list_active_units()
RETURNS TABLE (id uuid, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id, u.name
  FROM public.units u
  WHERE u.active = true
  ORDER BY u.name;
$$;

-- Allow anon and authenticated to call this function
GRANT EXECUTE ON FUNCTION public.list_active_units() TO anon, authenticated;
