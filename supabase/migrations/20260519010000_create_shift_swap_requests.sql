-- Tabela de solicitações de troca de plantão
CREATE TABLE public.shift_swap_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID NOT NULL REFERENCES public.shifts(id) ON DELETE CASCADE,
  requester_id UUID NOT NULL REFERENCES public.collaborators(id) ON DELETE CASCADE,
  target_id UUID NOT NULL REFERENCES public.collaborators(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente','aceita','recusada','cancelada')),
  reason TEXT,
  response_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ
);

CREATE INDEX idx_swap_requests_shift ON public.shift_swap_requests(shift_id);
CREATE INDEX idx_swap_requests_requester ON public.shift_swap_requests(requester_id);
CREATE INDEX idx_swap_requests_target ON public.shift_swap_requests(target_id);
CREATE INDEX idx_swap_requests_status ON public.shift_swap_requests(status);

CREATE TRIGGER trg_swap_requests_updated
  BEFORE UPDATE ON public.shift_swap_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.shift_swap_requests ENABLE ROW LEVEL SECURITY;

-- Profissional que solicitou pode ver suas solicitações
CREATE POLICY "Requester views own swap requests"
ON public.shift_swap_requests FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = requester_id AND c.user_id = auth.uid()
  )
);

-- Profissional alvo pode ver solicitações recebidas
CREATE POLICY "Target views received swap requests"
ON public.shift_swap_requests FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = target_id AND c.user_id = auth.uid()
  )
);

-- Admins podem ver todas
CREATE POLICY "Admins manage swap requests"
ON public.shift_swap_requests FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Gestores podem ver as da sua unidade
CREATE POLICY "Gestores view unit swap requests"
ON public.shift_swap_requests FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'gestor')
  AND EXISTS (
    SELECT 1 FROM public.shifts s
    WHERE s.id = shift_id
      AND s.unit_id IN (SELECT public.user_unit_ids(auth.uid()))
  )
);

-- Profissional pode criar solicitação (requester deve ser ele)
CREATE POLICY "Requester creates swap request"
ON public.shift_swap_requests FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = requester_id AND c.user_id = auth.uid()
  )
);

-- Requester pode atualizar (cancelar) suas próprias
CREATE POLICY "Requester updates own swap request"
ON public.shift_swap_requests FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = requester_id AND c.user_id = auth.uid()
  )
);

-- Target pode atualizar (aceitar/recusar) solicitações recebidas
CREATE POLICY "Target updates received swap request"
ON public.shift_swap_requests FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = target_id AND c.user_id = auth.uid()
  )
);
