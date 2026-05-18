-- Drop the old policy that causes permission denied for anon role
DROP POLICY IF EXISTS "Anyone can view active units" ON public.units;

-- Create a policy exclusively for anon to only view active units (without calling has_role)
CREATE POLICY "Anon can view active units"
ON public.units FOR SELECT
TO anon
USING (active = true);

-- Create a policy for authenticated users that allows them to view active units, 
-- or view all units if they are admin/gestor
CREATE POLICY "Authenticated can view active units"
ON public.units FOR SELECT
TO authenticated
USING (
  active = true 
  OR public.has_role(auth.uid(), 'admin') 
  OR public.has_role(auth.uid(), 'gestor')
);
