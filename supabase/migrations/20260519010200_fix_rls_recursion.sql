-- Drop das políticas defeituosas (que causavam recursão infinita ou não funcionavam)
DROP POLICY IF EXISTS "Profissional views same unit and category collaborators" ON public.collaborators;
DROP POLICY IF EXISTS "Profissional views unit category shifts" ON public.shifts;

-- 1. Criar uma função SECURITY DEFINER para obter os dados do profissional logado
-- Isso contorna o problema de recursão infinita ao tentar ler a tabela collaborators
-- dentro da própria política de RLS da tabela collaborators.
CREATE OR REPLACE FUNCTION public.get_my_collaborator()
RETURNS TABLE (unit_id uuid, category public.user_category)
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY 
  SELECT c.unit_id, c.category
  FROM public.collaborators c
  WHERE c.user_id = auth.uid()
  LIMIT 1;
END;
$$;

-- 2. Recriar a política de Colaboradores usando a função
CREATE POLICY "Profissional views same unit and category collaborators"
ON public.collaborators FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.get_my_collaborator() my
    WHERE my.unit_id = collaborators.unit_id
      AND my.unit_id IS NOT NULL
      AND (my.category IS NULL OR collaborators.category IS NULL OR my.category = collaborators.category)
  )
);

-- 3. Recriar a política de Plantões (Shifts) usando a função
CREATE POLICY "Profissional views unit category shifts"
ON public.shifts FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.get_my_collaborator() my
    JOIN public.collaborators target ON target.id = shifts.collaborator_id
    WHERE my.unit_id = shifts.unit_id
      AND my.unit_id IS NOT NULL
      AND (my.category IS NULL OR target.category IS NULL OR target.category = my.category)
  )
);
