import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Save, Search, Eye, AlertTriangle, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { findCollaboratorByCpf, commitShifts } from "@/lib/shifts.functions";
import { listSectors } from "@/lib/sectors.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/escala/manual")({
  component: ManualPage,
  head: () => ({ meta: [{ title: "Cadastrar Plantão Manual — PlantãoGo" }] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
});

const CATEGORIES = [
  { value: "medico", label: "Médico" },
  { value: "enfermeiro", label: "Enfermeiro" },
  { value: "tecnico_enfermagem", label: "Técnico de Enfermagem" },
  { value: "fisioterapeuta", label: "Fisioterapeuta" },
  { value: "outro", label: "Outro" },
];

const WEEKDAYS = [
  { value: 0, label: "Dom" },
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
];

const DURATIONS = [
  { value: "6", label: "6 horas" },
  { value: "12", label: "12 horas" },
  { value: "24", label: "24 horas" },
];

type Profile = "fixed_weekdays" | "12x36" | "24x72" | "even_days" | "odd_days" | "free_dates";

const PROFILES: { value: Profile; label: string; fixedDuration?: "12" | "24" }[] = [
  { value: "fixed_weekdays", label: "Dias fixos da semana" },
  { value: "12x36", label: "12x36 (12h plantão, 36h descanso)", fixedDuration: "12" },
  { value: "24x72", label: "24x72 (24h plantão, 72h descanso)", fixedDuration: "24" },
  { value: "even_days", label: "Dias pares do mês" },
  { value: "odd_days", label: "Dias ímpares do mês" },
  { value: "free_dates", label: "Datas livres (seleção manual)" },
];

const now = new Date();

type Form = {
  cpf: string;
  full_name: string;
  category: string;
  sector: string;
  month: number;
  year: number;
  start_day: number;
  profile: Profile;
  weekdays: number[];
  free_dates: string[];
  start_time: string;
  duration: "6" | "12" | "24";
  shift_type: string;
  shifts_count: number;
  notes: string;
  exists?: boolean;
};

const EMPTY: Form = {
  cpf: "",
  full_name: "",
  category: "enfermeiro",
  sector: "",
  month: now.getMonth() + 1,
  year: now.getFullYear(),
  start_day: 1,
  profile: "fixed_weekdays",
  weekdays: [1, 2, 3, 4, 5],
  free_dates: [],
  start_time: "07:00",
  duration: "12",
  shift_type: "diurno",
  shifts_count: 0,
  notes: "",
};

function addMinutes(time: string, mins: number) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + mins;
  const hh = Math.floor((total % (24 * 60)) / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function fmtDate(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

type Segment = {
  shift_date: string;
  start_time: string;
  end_time: string;
  weekday: number;
  duration: string;
  spans?: boolean;
};

/** Calcula os dias do mês conforme o perfil de escala. */
function computeDays(form: Form): number[] {
  const total = daysInMonth(form.year, form.month);
  const start = Math.max(1, Math.min(form.start_day || 1, total));
  switch (form.profile) {
    case "fixed_weekdays": {
      const set = new Set(form.weekdays);
      const out: number[] = [];
      for (let d = start; d <= total; d++) {
        const wd = new Date(form.year, form.month - 1, d).getDay();
        if (set.has(wd)) out.push(d);
      }
      return out;
    }
    case "12x36": {
      // 12h plantão + 36h descanso = ciclo de 48h => a cada 2 dias
      const out: number[] = [];
      for (let d = start; d <= total; d += 2) out.push(d);
      return out;
    }
    case "24x72": {
      // 24h plantão + 72h descanso = ciclo de 96h => a cada 4 dias
      const out: number[] = [];
      for (let d = start; d <= total; d += 4) out.push(d);
      return out;
    }
    case "even_days": {
      const out: number[] = [];
      for (let d = Math.max(start, 2); d <= total; d++) if (d % 2 === 0) out.push(d);
      return out;
    }
    case "odd_days": {
      const out: number[] = [];
      for (let d = start; d <= total; d++) if (d % 2 === 1) out.push(d);
      return out;
    }
    case "free_dates": {
      return form.free_dates
        .map((s) => {
          const [y, m, d] = s.split("-").map(Number);
          return y === form.year && m === form.month ? d : null;
        })
        .filter((d): d is number => d !== null)
        .sort((a, b) => a - b);
    }
  }
}

function effectiveDuration(form: Form): "6" | "12" | "24" {
  const p = PROFILES.find((x) => x.value === form.profile);
  return (p?.fixedDuration ?? form.duration) as "6" | "12" | "24";
}

function inferShiftType(startTime: string, duration: "6" | "12" | "24") {
  if (duration === "24") return "24h";
  const hour = parseInt(startTime.slice(0, 2), 10);
  if (Number.isNaN(hour)) return "";
  return hour >= 6 && hour < 18 ? "diurno" : "noturno";
}

function expandSegments(form: Form): Segment[] {
  const out: Segment[] = [];
  const duration = effectiveDuration(form);
  const dur = parseInt(duration, 10);
  let days = computeDays(form);
  if (form.shifts_count && form.shifts_count > 0) days = days.slice(0, form.shifts_count);
  for (const d of days) {
    const dt = new Date(form.year, form.month - 1, d);
    const wd = dt.getDay();
    const dateStr = fmtDate(form.year, form.month, d);
    if (dur === 24) {
      out.push({
        shift_date: dateStr,
        start_time: form.start_time,
        end_time: "23:59",
        weekday: wd,
        duration: "24h (parte 1)",
        spans: true,
      });
      const next = new Date(form.year, form.month - 1, d + 1);
      const nextStr = fmtDate(next.getFullYear(), next.getMonth() + 1, next.getDate());
      out.push({
        shift_date: nextStr,
        start_time: "00:00",
        end_time: form.start_time === "00:00" ? "23:59" : form.start_time,
        weekday: next.getDay(),
        duration: "24h (parte 2)",
        spans: true,
      });
    } else {
      const end = addMinutes(form.start_time, dur * 60);
      if (end <= form.start_time) {
        out.push({
          shift_date: dateStr,
          start_time: form.start_time,
          end_time: "23:59",
          weekday: wd,
          duration: `${dur}h (parte 1)`,
          spans: true,
        });
        const next = new Date(form.year, form.month - 1, d + 1);
        const nextStr = fmtDate(next.getFullYear(), next.getMonth() + 1, next.getDate());
        out.push({
          shift_date: nextStr,
          start_time: "00:00",
          end_time: end,
          weekday: next.getDay(),
          duration: `${dur}h (parte 2)`,
          spans: true,
        });
      } else {
        out.push({
          shift_date: dateStr,
          start_time: form.start_time,
          end_time: end,
          weekday: wd,
          duration: `${dur}h`,
        });
      }
    }
  }
  return out;
}

function ManualPage() {
  const { roles, user } = useAuth();
  const canWrite = roles.includes("admin") || roles.includes("gestor");
  const [units, setUnits] = useState<{ id: string; name: string }[]>([]);
  const [unitId, setUnitId] = useState<string>("");
  const [sectors, setSectors] = useState<{ id: string; name: string }[]>([]);
  const [sectorsLoading, setSectorsLoading] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [preview, setPreview] = useState<Segment[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [newFreeDate, setNewFreeDate] = useState<string>("");

  const findFn = useServerFn(findCollaboratorByCpf);
  const commitFn = useServerFn(commitShifts);
  const listSectorsFn = useServerFn(listSectors);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const isAdmin = roles.includes("admin");
      const { data } = await supabase
        .from("units")
        .select("id, name")
        .eq("active", true)
        .order("name");
      let list = data ?? [];
      if (!isAdmin) {
        const { data: own } = await supabase
          .from("user_units")
          .select("unit_id")
          .eq("user_id", user.id);
        const allowed = new Set((own ?? []).map((u) => u.unit_id));
        list = list.filter((u) => allowed.has(u.id));
      }
      setUnits(list);
      if (list.length === 1) setUnitId(list[0].id);
    })();
  }, [user, roles]);

  useEffect(() => {
    if (!unitId) {
      setSectors([]);
      return;
    }
    setSectorsLoading(true);
    setForm((f) => ({ ...f, sector: "" }));
    listSectorsFn({ data: { unitId, onlyActive: true } })
      .then((rows: any) => setSectors(rows.map((r: any) => ({ id: r.id, name: r.name }))))
      .catch((e: any) => toast.error(e.message))
      .finally(() => setSectorsLoading(false));
  }, [unitId, listSectorsFn]);

  const profileMeta = useMemo(
    () => PROFILES.find((p) => p.value === form.profile)!,
    [form.profile],
  );
  const currentDuration = effectiveDuration(form);
  const durationLocked = !!profileMeta.fixedDuration;
  const showWeekdays = form.profile === "fixed_weekdays";
  const showFreeDates = form.profile === "free_dates";

  useEffect(() => {
    const inferred = inferShiftType(form.start_time, currentDuration);
    if (!inferred || form.shift_type === inferred) return;
    setForm((f) => ({ ...f, shift_type: inferred }));
  }, [currentDuration, form.start_time, form.shift_type]);

  const onLookup = async () => {
    const cpf = form.cpf.replace(/\D/g, "");
    if (cpf.length !== 11) return toast.error("Informe um CPF com 11 dígitos");
    try {
      const c = await findFn({ data: { cpf } });
      if (c) {
        setForm((f) => ({
          ...f,
          cpf,
          full_name: c.full_name,
          category: c.category ?? f.category,
          exists: true,
        }));
        toast.success(`Colaborador encontrado: ${c.full_name}`);
      } else {
        setForm((f) => ({ ...f, cpf, exists: false }));
        toast.info("CPF não cadastrado — será criado como provisório");
      }
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const validateForm = (): string[] => {
    const errs: string[] = [];
    if (!unitId) errs.push("Selecione a unidade");
    const cpf = form.cpf.replace(/\D/g, "");
    if (cpf.length !== 11) errs.push("CPF inválido");
    if (form.full_name.trim().length < 2) errs.push("Nome obrigatório");
    if (!CATEGORIES.find((c) => c.value === form.category)) errs.push("Categoria inválida");
    if (!form.sector.trim()) errs.push("Setor obrigatório");
    if (!form.month || !form.year) errs.push("Mês/ano obrigatórios");
    const maxDay = daysInMonth(form.year, form.month);
    if (!form.start_day || form.start_day < 1 || form.start_day > maxDay)
      errs.push("Dia de início inválido");
    if (!form.profile) errs.push("Perfil de escala obrigatório");
    if (!/^\d{2}:\d{2}$/.test(form.start_time)) errs.push("Hora de início inválida");
    const dur = effectiveDuration(form);
    if (!["6", "12", "24"].includes(dur)) errs.push("Duração obrigatória");
    if (!form.shift_type.trim()) errs.push("Tipo de plantão obrigatório");
    if (form.profile === "fixed_weekdays" && form.weekdays.length === 0)
      errs.push("Selecione ao menos um dia da semana");
    if (form.profile === "free_dates" && form.free_dates.length === 0)
      errs.push("Selecione ao menos uma data");
    return errs;
  };

  const onPreview = () => {
    const errs = validateForm();
    if (errs.length) {
      toast.error(errs.join(" • "));
      setPreview(null);
      return;
    }
    const segs = expandSegments(form);
    if (!segs.length) {
      toast.warning("Nenhuma data gerada para esse mês e perfil");
      setPreview([]);
      return;
    }
    setPreview(segs);
  };

  const onSave = async () => {
    const errs = validateForm();
    if (errs.length) return toast.error(errs.join(" • "));
    const segs = preview ?? expandSegments(form);
    if (!segs.length) return toast.error("Nenhuma data a salvar");
    setBusy(true);
    try {
      const cpf = form.cpf.replace(/\D/g, "");
      const rows = segs.map((s) => ({
        cpf,
        full_name: form.full_name.trim(),
        category: form.category,
        sector: form.sector.trim(),
        shift_date: s.shift_date,
        start_time: s.start_time,
        end_time: s.end_time,
        shift_type: form.shift_type.trim(),
        notes: [form.notes, `Perfil: ${profileMeta.label}`].filter(Boolean).join(" — "),
      }));
      const res = await commitFn({ data: { unitId, source: "manual", rows: rows as any } });
      const parts = [`${res.created} plantões criados`];
      if (res.skipped) parts.push(`${res.skipped} duplicados ignorados`);
      if (res.errors.length) parts.push(`${res.errors.length} com conflito`);
      toast.success(parts.join(" • "));
      if (res.errors.length)
        toast.warning(
          res.errors
            .slice(0, 3)
            .map((e) => e.error)
            .join(" | "),
        );
      setPreview(null);
      setForm({ ...EMPTY, month: form.month, year: form.year });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y - 1, y, y + 1, y + 2];
  }, []);

  const toggleWeekday = (v: number) => {
    setForm((f) => ({
      ...f,
      weekdays: f.weekdays.includes(v)
        ? f.weekdays.filter((x) => x !== v)
        : [...f.weekdays, v].sort(),
    }));
  };

  const addFreeDate = () => {
    if (!newFreeDate) return;
    const [y, m] = newFreeDate.split("-").map(Number);
    if (y !== form.year || m !== form.month) {
      return toast.error("A data deve estar no mês/ano selecionado");
    }
    setForm((f) =>
      f.free_dates.includes(newFreeDate)
        ? f
        : { ...f, free_dates: [...f.free_dates, newFreeDate].sort() },
    );
    setNewFreeDate("");
  };

  const removeFreeDate = (d: string) => {
    setForm((f) => ({ ...f, free_dates: f.free_dates.filter((x) => x !== d) }));
  };

  if (!canWrite)
    return (
      <Card>
        <CardContent className="p-8 text-sm text-muted-foreground">Sem permissão.</CardContent>
      </Card>
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Cadastrar Plantão Manual</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Cadastro de escala mensal por perfil de jornada.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Unidade</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={unitId} onValueChange={setUnitId}>
            <SelectTrigger className="max-w-md">
              <SelectValue placeholder="Selecione a unidade" />
            </SelectTrigger>
            <SelectContent>
              {units.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados do plantão</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <Label>CPF *</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  value={form.cpf}
                  onChange={(e) => setForm((f) => ({ ...f, cpf: e.target.value }))}
                  placeholder="000.000.000-00"
                  maxLength={14}
                />
                <Button type="button" variant="outline" size="icon" onClick={onLookup}>
                  <Search className="h-4 w-4" />
                </Button>
              </div>
              {form.exists === true && (
                <p className="text-xs text-success mt-1">Colaborador existente</p>
              )}
              {form.exists === false && (
                <p className="text-xs text-warning mt-1">Será criado como provisório</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <Label>Nome completo *</Label>
              <Input
                className="mt-1"
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                maxLength={200}
              />
            </div>
            <div>
              <Label>Categoria profissional *</Label>
              <Select
                value={form.category}
                onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Setor *</Label>
              <Select
                value={form.sector}
                onValueChange={(v) => setForm((f) => ({ ...f, sector: v }))}
                disabled={!unitId || sectorsLoading}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue
                    placeholder={
                      !unitId
                        ? "Escolha a unidade primeiro"
                        : sectorsLoading
                          ? "Carregando..."
                          : sectors.length
                            ? "Selecione o setor"
                            : "Nenhum setor ativo nesta unidade"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {sectors.map((s) => (
                    <SelectItem key={s.id} value={s.name}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {unitId && !sectorsLoading && sectors.length === 0 && (
                <p className="text-xs text-warning mt-1">
                  Cadastre setores ativos em Unidades para esta unidade.
                </p>
              )}
            </div>
            <div>
              <Label>Tipo de plantão *</Label>
              <Input
                className="mt-1"
                value={form.shift_type}
                onChange={(e) => setForm((f) => ({ ...f, shift_type: e.target.value }))}
                maxLength={50}
              />
              <p className="text-xs text-muted-foreground mt-1">Atualizado pelo horário.</p>
            </div>

            <div>
              <Label>Mês *</Label>
              <Select
                value={String(form.month)}
                onValueChange={(v) => setForm((f) => ({ ...f, month: parseInt(v, 10) }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <SelectItem key={m} value={String(m)}>
                      {String(m).padStart(2, "0")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ano *</Label>
              <Select
                value={String(form.year)}
                onValueChange={(v) => setForm((f) => ({ ...f, year: parseInt(v, 10) }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Dia de início *</Label>
              <Input
                type="number"
                min={1}
                max={daysInMonth(form.year, form.month)}
                className="mt-1"
                value={form.start_day}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    start_day: Math.max(1, parseInt(e.target.value || "1", 10) || 1),
                  }))
                }
              />
              <p className="text-xs text-muted-foreground mt-1">
                Primeira data considerada para geração automática.
              </p>
            </div>

            <div className="sm:col-span-2">
              <Label>Perfil de escala *</Label>
              <Select
                value={form.profile}
                onValueChange={(v) => setForm((f) => ({ ...f, profile: v as Profile }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROFILES.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Hora de início *</Label>
              <Input
                type="time"
                className="mt-1"
                value={form.start_time}
                onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
              />
            </div>
            <div>
              <Label>
                Duração *
                {durationLocked && (
                  <span className="text-xs text-muted-foreground ml-1">(definida pelo perfil)</span>
                )}
              </Label>
              <Select
                value={effectiveDuration(form)}
                onValueChange={(v) => setForm((f) => ({ ...f, duration: v as Form["duration"] }))}
                disabled={durationLocked}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => (
                    <SelectItem key={d.value} value={d.value}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                Término:{" "}
                <strong>
                  {effectiveDuration(form) === "24"
                    ? form.start_time
                    : addMinutes(form.start_time, parseInt(effectiveDuration(form), 10) * 60)}
                </strong>
                {effectiveDuration(form) === "24" && " (dia seguinte)"}
              </p>
            </div>
          </div>

          {showWeekdays && (
            <div>
              <Label>Dias da semana *</Label>
              <div className="flex flex-wrap gap-3 mt-2">
                {WEEKDAYS.map((w) => (
                  <label key={w.value} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={form.weekdays.includes(w.value)}
                      onCheckedChange={() => toggleWeekday(w.value)}
                    />
                    {w.label}
                  </label>
                ))}
              </div>
            </div>
          )}

          {showFreeDates && (
            <div>
              <Label>Datas selecionadas *</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  type="date"
                  value={newFreeDate}
                  min={fmtDate(form.year, form.month, 1)}
                  max={fmtDate(form.year, form.month, daysInMonth(form.year, form.month))}
                  onChange={(e) => setNewFreeDate(e.target.value)}
                  className="max-w-xs"
                />
                <Button type="button" variant="outline" onClick={addFreeDate}>
                  Adicionar data
                </Button>
              </div>
              {form.free_dates.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {form.free_dates.map((d) => (
                    <Badge key={d} variant="secondary" className="gap-1">
                      {d.split("-").reverse().join("/")}
                      <button type="button" onClick={() => removeFreeDate(d)} className="ml-1">
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <Label>Quantidade de plantões no mês</Label>
              <Input
                type="number"
                min={0}
                max={daysInMonth(form.year, form.month)}
                className="mt-1"
                value={form.shifts_count}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    shifts_count: Math.max(0, parseInt(e.target.value || "0", 10) || 0),
                  }))
                }
              />
              <p className="text-xs text-muted-foreground mt-1">
                Limita o total de plantões gerados pelo perfil. <strong>0 = sem limite</strong> (usa
                todas as datas do perfil).
              </p>
            </div>
          </div>

          <div>
            <Label>Observações</Label>
            <Textarea
              className="mt-1"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              maxLength={500}
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onPreview}>
              <Eye className="h-4 w-4 mr-2" />
              Pré-visualizar
            </Button>
            <Button type="button" onClick={onSave} disabled={busy}>
              <Save className="h-4 w-4 mr-2" />
              Salvar escala mensal
            </Button>
          </div>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              Prévia — {preview.length} plantão(ões) • {profileMeta.label}
              {preview.some((s) => s.spans) && (
                <Badge variant="secondary" className="gap-1">
                  <AlertTriangle className="h-3 w-3" /> turnos que cruzam a meia-noite são divididos
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {preview.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma data gerada.</p>
            ) : (
              <div className="overflow-x-auto border rounded-md max-h-96">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs uppercase sticky top-0">
                    <tr>
                      <th className="p-2">Data</th>
                      <th className="p-2">Dia</th>
                      <th className="p-2">Início</th>
                      <th className="p-2">Término</th>
                      <th className="p-2">Duração</th>
                      <th className="p-2">Perfil</th>
                      <th className="p-2">Setor</th>
                      <th className="p-2">Unidade</th>
                      <th className="p-2">Colaborador</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((s, i) => (
                      <tr key={i} className="border-t">
                        <td className="p-2">{s.shift_date.split("-").reverse().join("/")}</td>
                        <td className="p-2">{WEEKDAYS[s.weekday].label}</td>
                        <td className="p-2">{s.start_time}</td>
                        <td className="p-2">{s.end_time}</td>
                        <td className="p-2">{s.duration}</td>
                        <td className="p-2">{profileMeta.label}</td>
                        <td className="p-2">{form.sector}</td>
                        <td className="p-2">{units.find((u) => u.id === unitId)?.name ?? "—"}</td>
                        <td className="p-2">{form.full_name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
