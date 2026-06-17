CREATE TABLE IF NOT EXISTS public.shift_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID NOT NULL REFERENCES public.shifts(id) ON DELETE CASCADE,
  collaborator_id UUID NOT NULL REFERENCES public.collaborators(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pendente',
  check_in_at TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  check_in_lat NUMERIC,
  check_in_lng NUMERIC,
  check_out_lat NUMERIC,
  check_out_lng NUMERIC,
  check_in_note TEXT,
  check_out_note TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(shift_id)
);

CREATE INDEX IF NOT EXISTS idx_shift_attendance_shift ON public.shift_attendance(shift_id);
CREATE INDEX IF NOT EXISTS idx_shift_attendance_unit_status
  ON public.shift_attendance(unit_id, status);

CREATE TRIGGER trg_shift_attendance_updated_at
BEFORE UPDATE ON public.shift_attendance
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.official_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal',
  unit_id UUID REFERENCES public.units(id) ON DELETE CASCADE,
  audience TEXT NOT NULL DEFAULT 'todos',
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_official_announcements_active_created
  ON public.official_announcements(active, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_official_announcements_unit
  ON public.official_announcements(unit_id);

CREATE TRIGGER trg_official_announcements_updated_at
BEFORE UPDATE ON public.official_announcements
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.announcement_reads (
  announcement_id UUID NOT NULL REFERENCES public.official_announcements(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

ALTER TABLE public.shift_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.official_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and gestores view attendance"
ON public.shift_attendance FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR (
    public.has_role(auth.uid(), 'gestor')
    AND EXISTS (
      SELECT 1 FROM public.user_units uu
      WHERE uu.user_id = auth.uid() AND uu.unit_id = shift_attendance.unit_id
    )
  )
  OR EXISTS (
    SELECT 1 FROM public.collaborators c
    WHERE c.id = shift_attendance.collaborator_id AND c.user_id = auth.uid()
  )
);

CREATE POLICY "Users view active announcements"
ON public.official_announcements FOR SELECT TO authenticated
USING (
  active = true
  AND (
    unit_id IS NULL
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_units uu
      WHERE uu.user_id = auth.uid() AND uu.unit_id = official_announcements.unit_id
    )
    OR EXISTS (
      SELECT 1 FROM public.collaborators c
      WHERE c.user_id = auth.uid() AND c.unit_id = official_announcements.unit_id
    )
  )
);

CREATE POLICY "Admins and gestores manage announcements"
ON public.official_announcements FOR ALL TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR (
    public.has_role(auth.uid(), 'gestor')
    AND (
      unit_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.user_units uu
        WHERE uu.user_id = auth.uid() AND uu.unit_id = official_announcements.unit_id
      )
    )
  )
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  OR (
    public.has_role(auth.uid(), 'gestor')
    AND unit_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.user_units uu
      WHERE uu.user_id = auth.uid() AND uu.unit_id = official_announcements.unit_id
    )
  )
);

CREATE POLICY "Users manage own announcement reads"
ON public.announcement_reads FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
