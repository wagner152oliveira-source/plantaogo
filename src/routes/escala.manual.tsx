import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Save, Search, Eye, AlertTriangle } from "lucide-react";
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

const now = new Date();

type Form = {
  cpf: string;
  full_name: string;
  category: string;
  sector: string;
  month: number;
  year: number;
  shifts_count: number;
  start_time: string;
  duration: "6" | "12" | "24";
  shift_type: string;
  notes: string;
  exists?: boolean;
};

const EMPTY: Form = {
  cpf: "", full_name: "", category: "enfermeiro", sector: "",
  month: now.getMonth() + 1, year: now.getFullYear(), shifts_count: 10,
  start_time: "07:00", duration: "12", shift_type: "diurno", notes: "",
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

/** Distribui N plantões uniformemente ao longo do mês. */
function distributeDays(year: number, month: number, count: number): number[] {
  const total = daysInMonth(year, month);
  const n = Math.max(1, Math.min(count, total));
  const days: number[] = [];
  for (let i = 0; i < n; i++) {
    const d = Math.round(((i + 0.5) * total) / n);
    days.push(Math.max(1, Math.min(total, d)));
  }
  // remove eventuais duplicatas por arredondamento
  return Array.from(new Set(days));
}

function expandSegments(form: Form): Segment[] {
  const out: Segment[] = [];
  const dur = parseInt(form.duration, 10);
  const days = distributeDays(form.year, form.month, form.shifts_count);
  for (const d of days) {
    const dt = new Date(form.year, form.month - 1, d);
    const wd = dt.getDay();
    const dateStr = fmtDate(form.year, form.month, d);
    if (dur === 24) {
      // split into d 07:00-23:59 + d+1 00:00-(start)
      out.push({ shift_date: dateStr, start_time: form.start_time, end_time: "23:59", weekday: wd, duration: "24h (parte 1)", spans: true });
      const next = new Date(form.year, form.month - 1, d + 1);
      const nextStr = fmtDate(next.getFullYear(), next.getMonth() + 1, next.getDate());
      out.push({ shift_date: nextStr, start_time: "00:00", end_time: form.start_time === "00:00" ? "23:59" : form.start_time, weekday: next.getDay(), duration: "24h (parte 2)", spans: true });
    } else {
      const end = addMinutes(form.start_time, dur * 60);
      if (end <= form.start_time) {
        // crosses midnight (e.g. 12h starting 19:00 -> 07:00 next day)
        out.push({ shift_date: dateStr, start_time: form.start_time, end_time: "23:59", weekday: wd, duration: `${dur}h (parte 1)`, spans: true });
        const next = new Date(form.year, form.month - 1, d + 1);
        const nextStr = fmtDate(next.getFullYear(), next.getMonth() + 1, next.getDate());
        out.push({ shift_date: nextStr, start_time: "00:00", end_time: end, weekday: next.getDay(), duration: `${dur}h (parte 2)`, spans: true });
      } else {
        out.push({ shift_date: dateStr, start_time: form.start_time, end_time: end, weekday: wd, duration: `${dur}h` });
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

  const findFn = useServerFn(findCollaboratorByCpf);
  const commitFn = useServerFn(commitShifts);
  const listSectorsFn = useServerFn(listSectors);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const isAdmin = roles.includes("admin");
      const { data } = await supabase.from("units").select("id, name").eq("active", true).order("name");
      let list = data ?? [];
      if (!isAdmin) {
        const { data: own } = await supabase.from("user_units").select("unit_id").eq("user_id", user.id);
        const allowed = new Set((own ?? []).map((u) => u.unit_id));
        list = list.filter((u) => allowed.has(u.id));
      }
      setUnits(list);
      if (list.length === 1) setUnitId(list[0].id);
    })();
  }, [user, roles]);

  // Carrega setores ativos quando a unidade muda
  useEffect(() => {
    if (!unitId) { setSectors([]); return; }
    setSectorsLoading(true);
    setForm((f) => ({ ...f, sector: "" }));
    listSectorsFn({ data: { unitId, onlyActive: true } })
      .then((rows: any) => setSectors(rows.map((r: any) => ({ id: r.id, name: r.name }))))
      .catch((e: any) => toast.error(e.message))
      .finally(() => setSectorsLoading(false));
  }, [unitId, listSectorsFn]);

  const onLookup = async () => {
    const cpf = form.cpf.replace(/\D/g, "");
    if (cpf.length !== 11) return toast.error("Informe um CPF com 11 dígitos");
    try {
      const c = await findFn({ data: { cpf } });
      if (c) {
        setForm((f) => ({ ...f, cpf, full_name: c.full_name, category: c.category ?? f.category, exists: true }));
        toast.success(`Colaborador encontrado: ${c.full_name}`);
      } else {
        setForm((f) => ({ ...f, cpf, exists: false }));
        toast.info("CPF não cadastrado — será criado como provisório");
      }
    } catch (e: any) { toast.error(e.message); }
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
    if (!form.shifts_count || form.shifts_count < 1) errs.push("Informe a quantidade de plantões");
    if (form.shifts_count > daysInMonth(form.year, form.month)) errs.push("Quantidade maior que dias do mês");
    if (!/^\d{2}:\d{2}$/.test(form.start_time)) errs.push("Hora de início inválida");
    if (!["6", "12", "24"].includes(form.duration)) errs.push("Duração obrigatória");
    if (!form.shift_type.trim()) errs.push("Tipo de plantão obrigatório");
    return errs;
  };

  const onPreview = () => {
    const errs = validateForm();
    if (errs.length) { toast.error(errs.join(" • ")); setPreview(null); return; }
    const segs = expandSegments(form);
    if (!segs.length) { toast.warning("Nenhuma data gerada para esse mês e dias da semana"); setPreview([]); return; }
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
        notes: form.notes || null,
      }));
      const res = await commitFn({ data: { unitId, source: "manual", rows: rows as any } });
      const parts = [`${res.created} plantões criados`];
      if (res.skipped) parts.push(`${res.skipped} duplicados ignorados`);
      if (res.errors.length) parts.push(`${res.errors.length} com conflito`);
      toast.success(parts.join(" • "));
      if (res.errors.length) toast.warning(res.errors.slice(0, 3).map((e) => e.error).join(" | "));
      setPreview(null);
      setForm({ ...EMPTY, month: form.month, year: form.year });
    } catch (e: any) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y - 1, y, y + 1, y + 2];
  }, []);

  if (!canWrite) return <Card><CardContent className="p-8 text-sm text-muted-foreground">Sem permissão.</CardContent></Card>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Cadastrar Plantão Manual</h1>
        <p className="text-muted-foreground text-sm mt-1">Cadastro mensal por dias fixos da semana.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Unidade</CardTitle></CardHeader>
        <CardContent>
          <Select value={unitId} onValueChange={setUnitId}>
            <SelectTrigger className="max-w-md"><SelectValue placeholder="Selecione a unidade" /></SelectTrigger>
            <SelectContent>{units.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Dados do plantão</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <Label>CPF *</Label>
              <div className="flex gap-2 mt-1">
                <Input value={form.cpf} onChange={(e) => setForm((f) => ({ ...f, cpf: e.target.value }))} placeholder="000.000.000-00" maxLength={14} />
                <Button type="button" variant="outline" size="icon" onClick={onLookup}><Search className="h-4 w-4" /></Button>
              </div>
              {form.exists === true && <p className="text-xs text-success mt-1">Colaborador existente</p>}
              {form.exists === false && <p className="text-xs text-warning mt-1">Será criado como provisório</p>}
            </div>
            <div className="sm:col-span-2">
              <Label>Nome completo *</Label>
              <Input className="mt-1" value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} maxLength={200} />
            </div>
            <div>
              <Label>Categoria profissional *</Label>
              <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Setor *</Label>
              <Select value={form.sector} onValueChange={(v) => setForm((f) => ({ ...f, sector: v }))} disabled={!unitId || sectorsLoading}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder={!unitId ? "Escolha a unidade primeiro" : sectorsLoading ? "Carregando..." : sectors.length ? "Selecione o setor" : "Nenhum setor ativo nesta unidade"} />
                </SelectTrigger>
                <SelectContent>
                  {sectors.map((s) => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {unitId && !sectorsLoading && sectors.length === 0 && (
                <p className="text-xs text-warning mt-1">Cadastre setores ativos em Unidades para esta unidade.</p>
              )}
            </div>
            <div>
              <Label>Tipo de plantão *</Label>
              <Input className="mt-1" value={form.shift_type} onChange={(e) => setForm((f) => ({ ...f, shift_type: e.target.value }))} maxLength={50} />
            </div>

            <div>
              <Label>Mês *</Label>
              <Select value={String(form.month)} onValueChange={(v) => setForm((f) => ({ ...f, month: parseInt(v, 10) }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <SelectItem key={m} value={String(m)}>{String(m).padStart(2, "0")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ano *</Label>
              <Select value={String(form.year)} onValueChange={(v) => setForm((f) => ({ ...f, year: parseInt(v, 10) }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Hora de início *</Label>
              <Input type="time" className="mt-1" value={form.start_time} onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))} />
            </div>
            <div>
              <Label>Duração *</Label>
              <Select value={form.duration} onValueChange={(v) => setForm((f) => ({ ...f, duration: v as Form["duration"] }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{DURATIONS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                Término: <strong>{form.duration === "24" ? form.start_time : addMinutes(form.start_time, parseInt(form.duration, 10) * 60)}</strong>
                {form.duration === "24" && " (dia seguinte)"}
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <Label>Quantidade de plantões no mês *</Label>
              <Input
                type="number"
                min={1}
                max={daysInMonth(form.year, form.month)}
                className="mt-1"
                value={form.shifts_count}
                onChange={(e) => setForm((f) => ({ ...f, shifts_count: Math.max(1, parseInt(e.target.value || "0", 10) || 0) }))}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Distribuídos uniformemente em {daysInMonth(form.year, form.month)} dias do mês.
              </p>
            </div>
          </div>

          <div>
            <Label>Observações</Label>
            <Textarea className="mt-1" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} maxLength={500} rows={2} />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onPreview}><Eye className="h-4 w-4 mr-2" />Pré-visualizar</Button>
            <Button type="button" onClick={onSave} disabled={busy}><Save className="h-4 w-4 mr-2" />Salvar escala mensal</Button>
          </div>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              Prévia — {preview.length} plantão(ões)
              {preview.some((s) => s.spans) && <Badge variant="secondary" className="gap-1"><AlertTriangle className="h-3 w-3" /> turnos que cruzam a meia-noite são divididos</Badge>}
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
                      <th className="p-2">Setor</th>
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
                        <td className="p-2">{form.sector}</td>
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
