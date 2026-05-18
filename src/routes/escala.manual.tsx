import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Plus, Save, X, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { findCollaboratorByCpf, commitShifts } from "@/lib/shifts.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/escala/manual")({
  component: ManualPage,
  head: () => ({ meta: [{ title: "Cadastrar Plantão — PlantãoGo" }] }),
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

type DraftShift = {
  cpf: string; full_name: string; category: string; sector: string;
  shift_date: string; start_time: string; end_time: string; shift_type: string;
  notes?: string; council?: string; council_number?: string; specialty?: string; phone?: string; email?: string;
  exists?: boolean;
};

const EMPTY: DraftShift = {
  cpf: "", full_name: "", category: "enfermeiro", sector: "",
  shift_date: "", start_time: "", end_time: "", shift_type: "diurno",
  notes: "", council: "", council_number: "", specialty: "", phone: "", email: "",
};

function ManualPage() {
  const { roles, user } = useAuth();
  const canWrite = roles.includes("admin") || roles.includes("gestor");
  const [units, setUnits] = useState<{ id: string; name: string }[]>([]);
  const [unitId, setUnitId] = useState<string>("");
  const [form, setForm] = useState<DraftShift>(EMPTY);
  const [drafts, setDrafts] = useState<DraftShift[]>([]);
  const [busy, setBusy] = useState(false);

  const findFn = useServerFn(findCollaboratorByCpf);
  const commitFn = useServerFn(commitShifts);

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

  const onLookup = async () => {
    const cpf = form.cpf.replace(/\D/g, "");
    if (cpf.length !== 11) return toast.error("Informe um CPF com 11 dígitos");
    try {
      const c = await findFn({ data: { cpf } });
      if (c) {
        setForm((f) => ({
          ...f, cpf, full_name: c.full_name, category: c.category ?? "enfermeiro",
          council: c.council ?? "", council_number: c.council_number ?? "",
          specialty: c.specialty ?? "", phone: c.phone ?? "", email: c.email ?? "", exists: true,
        }));
        toast.success(`Colaborador encontrado: ${c.full_name}`);
      } else {
        setForm((f) => ({ ...f, cpf, exists: false }));
        toast.info("CPF não cadastrado — preencha os dados do colaborador");
      }
    } catch (e: any) { toast.error(e.message); }
  };

  const addDraft = () => {
    const cpf = form.cpf.replace(/\D/g, "");
    const errors: string[] = [];
    if (cpf.length !== 11) errors.push("CPF inválido");
    if (!form.full_name.trim()) errors.push("Nome obrigatório");
    if (!form.sector.trim()) errors.push("Setor obrigatório");
    if (!form.shift_date.match(/^\d{4}-\d{2}-\d{2}$/)) errors.push("Data inválida");
    if (!form.start_time.match(/^\d{2}:\d{2}$/)) errors.push("Hora início inválida");
    if (!form.end_time.match(/^\d{2}:\d{2}$/)) errors.push("Hora término inválida");
    if (form.start_time && form.end_time && form.end_time <= form.start_time) errors.push("Hora término > início");
    if (errors.length) return toast.error(errors.join(" • "));
    setDrafts((d) => [...d, { ...form, cpf }]);
    setForm({ ...EMPTY, category: form.category, shift_type: form.shift_type });
    toast.success("Plantão adicionado à lista");
  };

  const removeDraft = (i: number) => setDrafts((d) => d.filter((_, idx) => idx !== i));

  const saveAll = async () => {
    if (!unitId) return toast.error("Selecione a unidade");
    if (!drafts.length) return toast.error("Adicione pelo menos um plantão");
    setBusy(true);
    try {
      const res = await commitFn({ data: { unitId, source: "manual", rows: drafts as any } });
      toast.success(`${res.created} plantões salvos${res.skipped ? ` (${res.skipped} duplicados ignorados)` : ""}`);
      if (res.errors.length) toast.error(`${res.errors.length} falhas: ${res.errors.map((e) => e.error).join(", ")}`);
      setDrafts([]);
    } catch (e: any) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  if (!canWrite) return <Card><CardContent className="p-8 text-sm text-muted-foreground">Sem permissão.</CardContent></Card>;

  const set = (k: keyof DraftShift) => (e: any) => setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Cadastrar Plantão Manual</h1>
        <p className="text-muted-foreground text-sm mt-1">Adicione um ou vários plantões antes de salvar.</p>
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
        <CardHeader><CardTitle className="text-base">Novo plantão</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <Label>CPF *</Label>
              <div className="flex gap-2 mt-1">
                <Input value={form.cpf} onChange={set("cpf")} placeholder="000.000.000-00" maxLength={14} />
                <Button type="button" variant="outline" size="icon" onClick={onLookup}><Search className="h-4 w-4" /></Button>
              </div>
              {form.exists === true && <p className="text-xs text-success mt-1">Colaborador existente</p>}
              {form.exists === false && <p className="text-xs text-warning mt-1">Será criado como provisório</p>}
            </div>
            <div className="sm:col-span-2">
              <Label>Nome completo *</Label>
              <Input className="mt-1" value={form.full_name} onChange={set("full_name")} maxLength={200} />
            </div>
            <div>
              <Label>Categoria *</Label>
              <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Setor *</Label>
              <Input className="mt-1" value={form.sector} onChange={set("sector")} maxLength={100} />
            </div>
            <div>
              <Label>Tipo de plantão *</Label>
              <Input className="mt-1" value={form.shift_type} onChange={set("shift_type")} maxLength={50} />
            </div>
            <div>
              <Label>Data *</Label>
              <Input type="date" className="mt-1" value={form.shift_date} onChange={set("shift_date")} />
            </div>
            <div>
              <Label>Início *</Label>
              <Input type="time" className="mt-1" value={form.start_time} onChange={set("start_time")} />
            </div>
            <div>
              <Label>Término *</Label>
              <Input type="time" className="mt-1" value={form.end_time} onChange={set("end_time")} />
            </div>
            <div className="sm:col-span-3">
              <Label>Observações</Label>
              <Textarea className="mt-1" value={form.notes ?? ""} onChange={set("notes")} maxLength={500} rows={2} />
            </div>
            <div><Label>Conselho</Label><Input className="mt-1" value={form.council ?? ""} onChange={set("council")} maxLength={50} /></div>
            <div><Label>Nº Conselho</Label><Input className="mt-1" value={form.council_number ?? ""} onChange={set("council_number")} maxLength={50} /></div>
            <div><Label>Especialidade</Label><Input className="mt-1" value={form.specialty ?? ""} onChange={set("specialty")} maxLength={100} /></div>
            <div><Label>Telefone</Label><Input className="mt-1" value={form.phone ?? ""} onChange={set("phone")} maxLength={30} /></div>
            <div><Label>E-mail</Label><Input className="mt-1" type="email" value={form.email ?? ""} onChange={set("email")} maxLength={255} /></div>
          </div>
          <div className="flex justify-end">
            <Button type="button" onClick={addDraft}><Plus className="h-4 w-4 mr-2" />Adicionar à lista</Button>
          </div>
        </CardContent>
      </Card>

      {drafts.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Plantões a salvar ({drafts.length})</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto border rounded-md">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase">
                  <tr><th className="p-2">CPF</th><th className="p-2">Nome</th><th className="p-2">Data</th><th className="p-2">Horário</th><th className="p-2">Setor</th><th className="p-2">Tipo</th><th></th></tr>
                </thead>
                <tbody>
                  {drafts.map((d, i) => (
                    <tr key={i} className="border-t">
                      <td className="p-2">{d.cpf}{d.exists && <Badge variant="secondary" className="ml-2">existente</Badge>}</td>
                      <td className="p-2">{d.full_name}</td>
                      <td className="p-2">{d.shift_date}</td>
                      <td className="p-2">{d.start_time}–{d.end_time}</td>
                      <td className="p-2">{d.sector}</td>
                      <td className="p-2">{d.shift_type}</td>
                      <td className="p-2 text-right"><Button size="sm" variant="ghost" onClick={() => removeDraft(i)}><X className="h-4 w-4" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end mt-4">
              <Button onClick={saveAll} disabled={busy}><Save className="h-4 w-4 mr-2" />Salvar todos</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
