-- Allow professionals to view all shifts in their unit + category
CREATE POLICY "Profissional views unit category shifts"
ON public.shifts
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.collaborators self
    JOIN public.collaborators target ON target.id = shifts.collaborator_id
    WHERE self.user_id = auth.uid()
      AND self.unit_id = shifts.unit_id
      AND (self.category IS NULL OR target.category IS NULL OR target.category = self.category)
  )
);