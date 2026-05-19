-- Repasses de plantao: o profissional abre o plantao para outro assumir,
-- e a transferencia so acontece apos aprovacao do gestor/superadmin.
CREATE TABLE public.shift_handoff_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID NOT NULL REFERENCES public.shifts(id) ON DELETE CASCADE,
  requester_id UUID NOT NULL REFERENCES public.collaborators(id) ON DELETE CASCADE,
  claimed_by_id UUID REFERENCES public.collaborators(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'aberto'
    CHECK (status IN ('aberto','aguardando_aprovacao','aprovado','recusado','cancelado')),
  reason TEXT,
  claim_note TEXT,
  manager_note TEXT,
  decided_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_at TIMESTAMPTZ,
  decided_at TIMESTAMPTZ
);

CREATE INDEX idx_handoff_requests_shift ON public.shift_handoff_requests(shift_id);
CREATE INDEX idx_handoff_requests_requester ON public.shift_handoff_requests(requester_id);
CREATE INDEX idx_handoff_requests_claimed_by ON public.shift_handoff_requests(claimed_by_id);
CREATE INDEX idx_handoff_requests_status ON public.shift_handoff_requests(status);

CREATE TRIGGER trg_handoff_requests_updated
  BEFORE UPDATE ON public.shift_handoff_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.shift_handoff_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Requester views own handoff requests"
ON public.shift_handoff_requests FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = requester_id AND c.user_id = auth.uid()
  )
);

CREATE POLICY "Claimed professional views handoff requests"
ON public.shift_handoff_requests FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = claimed_by_id AND c.user_id = auth.uid()
  )
);

CREATE POLICY "Professionals view open unit handoff requests"
ON public.shift_handoff_requests FOR SELECT TO authenticated
USING (
  status = 'aberto'
  AND EXISTS (
    SELECT 1
    FROM public.collaborators me
    JOIN public.shifts s ON s.id = shift_id
    JOIN public.collaborators owner ON owner.id = s.collaborator_id
    WHERE me.user_id = auth.uid()
      AND me.status = 'ativo'
      AND me.unit_id = s.unit_id
      AND me.id <> requester_id
      AND (owner.category IS NULL OR me.category IS NULL OR owner.category = me.category)
  )
);

CREATE POLICY "Admins manage handoff requests"
ON public.shift_handoff_requests FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Gestores manage unit handoff requests"
ON public.shift_handoff_requests FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'gestor')
  AND EXISTS (
    SELECT 1 FROM public.shifts s
    WHERE s.id = shift_id
      AND s.unit_id IN (SELECT public.user_unit_ids(auth.uid()))
  )
)
WITH CHECK (
  public.has_role(auth.uid(), 'gestor')
  AND EXISTS (
    SELECT 1 FROM public.shifts s
    WHERE s.id = shift_id
      AND s.unit_id IN (SELECT public.user_unit_ids(auth.uid()))
  )
);

CREATE POLICY "Requester creates handoff request"
ON public.shift_handoff_requests FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = requester_id AND c.user_id = auth.uid()
  )
);

CREATE POLICY "Requester updates own handoff request"
ON public.shift_handoff_requests FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = requester_id AND c.user_id = auth.uid()
  )
);

CREATE POLICY "Professionals claim open handoff request"
ON public.shift_handoff_requests FOR UPDATE TO authenticated
USING (
  status = 'aberto'
  AND EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.user_id = auth.uid() AND c.status = 'ativo'
  )
);
