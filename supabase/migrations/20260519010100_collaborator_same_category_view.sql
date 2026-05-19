-- Permite que profissionais vejam colegas da mesma unidade e mesma categoria.
-- Necessário para que possam selecionar com quem trocar plantão.
CREATE POLICY "Profissional views same unit and category collaborators"
ON public.collaborators FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators self
    WHERE self.user_id = auth.uid()
      AND self.unit_id = collaborators.unit_id
      AND self.unit_id IS NOT NULL
      AND (self.category IS NULL OR collaborators.category IS NULL OR self.category = collaborators.category)
  )
);
