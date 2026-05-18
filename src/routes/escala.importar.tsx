import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Upload, FileSpreadsheet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { validateShifts, commitShifts } from "@/lib/shifts.functions";
import { parseSpreadsheet, downloadTemplate } from "@/lib/shift-template";
import { toast } from "sonner";

export const Route = createFileRoute("/escala/importar")({
  component: ImportPage,
  head: () => ({ meta: [{ title: "Importar Escala — PlantãoGo" }] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
});

function ImportPage() {
  const { roles, user } = useAuth();
  const canImport = roles.includes("admin") || roles.includes("gestor");
  const [units, setUnits] = useState<{ id: string; name: string }[]>([]);
  const [unitId, setUnitId] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [rows, setRows] = useState<any[]>([]);
  const [report, setReport] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const validateFn = useServerFn(validateShifts);
  const commitFn = useServerFn(commitShifts);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const isAdmin = roles.includes("admin");
      let q = supabase.from("units").select("id, name").eq("active", true).order("name");
      const { data } = await q;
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

  const onFile = async (f: File | null) => {
    if (!f) return;
    setFileName(f.name);
    try {
      const parsed = await parseSpreadsheet(f);
      setRows(parsed);
      setReport(null);
      toast.success(`${parsed.length} linhas lidas`);
    } catch (e: any) { toast.error("Falha ao ler planilha: " + e.message); }
  };

  const onValidate = async () => {
    if (!unitId) return toast.error("Selecione a unidade");
    if (!rows.length) return toast.error("Envie uma planilha primeiro");
    setBusy(true);
    try {
      const res = await validateFn({ data: { unitId, fileName, rows } });
      setReport(res);
    } catch (e: any) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  const onCommit = async () => {
    if (!report) return;
    const valid = report.rows.filter((r: any) => r.status === "valida").map((r: any) => r.normalized);
    if (!valid.length) return toast.error("Nenhuma linha válida para salvar");
    setBusy(true);
    try {
      const res = await commitFn({ data: { unitId, source: "planilha", fileName, rows: valid } });
      toast.success(`${res.created} plantões importados`);
      setRows([]); setReport(null); setFileName("");
    } catch (e: any) { toast.error(e.message); }
    finally { setBusy(false); }
  };

  const summary = report?.summary;

  if (!canImport) return <Card><CardContent className="p-8 text-sm text-muted-foreground">Sem permissão.</CardContent></Card>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Importar Escala</h1>
        <p className="text-muted-foreground text-sm mt-1">Envie uma planilha .xlsx ou .csv para cadastrar plantões em lote.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">1. Configuração</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Unidade</Label>
              <Select value={unitId} onValueChange={setUnitId}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione a unidade" /></SelectTrigger>
                <SelectContent>{units.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="outline" onClick={downloadTemplate}><Download className="h-4 w-4 mr-2" />Baixar modelo</Button>
            </div>
          </div>

          <div>
            <Label>Planilha (.xlsx ou .csv)</Label>
            <div className="mt-1 flex items-center gap-3">
              <input type="file" accept=".xlsx,.csv" onChange={(e) => onFile(e.target.files?.[0] ?? null)}
                     className="block text-sm file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:bg-primary file:text-primary-foreground hover:file:bg-primary/90" />
              {fileName && <span className="text-sm text-muted-foreground"><FileSpreadsheet className="h-4 w-4 inline mr-1" />{fileName} — {rows.length} linhas</span>}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button onClick={onValidate} disabled={busy || !rows.length || !unitId}><Upload className="h-4 w-4 mr-2" />Validar prévia</Button>
          </div>
        </CardContent>
      </Card>

      {report && (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base">2. Prévia</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-4">
                <Stat label="Total" value={summary.total} />
                <Stat label="Válidas" value={summary.validas} tone="success" />
                <Stat label="Erros" value={summary.erros} tone="danger" />
                <Stat label="Duplicadas" value={summary.duplicadas} tone="warning" />
                <Stat label="Conflitos" value={summary.conflitos} tone="warning" />
                <Stat label="CPFs novos" value={summary.cpfsNovos} />
                <Stat label="CPFs existentes" value={summary.cpfsExistentes} />
              </div>

              <div className="overflow-x-auto max-h-[500px] border rounded-md">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr className="text-left">
                      <th className="p-2">#</th><th className="p-2">Status</th><th className="p-2">CPF</th><th className="p-2">Nome</th>
                      <th className="p-2">Data</th><th className="p-2">Horário</th><th className="p-2">Setor</th><th className="p-2">Tipo</th><th className="p-2">Mensagens</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((r: any) => (
                      <tr key={r.index} className="border-t">
                        <td className="p-2">{r.index + 1}</td>
                        <td className="p-2"><StatusBadge s={r.status} /></td>
                        <td className="p-2">{r.normalized?.cpf}</td>
                        <td className="p-2">{r.normalized?.full_name}</td>
                        <td className="p-2 whitespace-nowrap">{r.normalized?.shift_date}</td>
                        <td className="p-2 whitespace-nowrap">{r.normalized?.start_time} – {r.normalized?.end_time}</td>
                        <td className="p-2">{r.normalized?.sector}</td>
                        <td className="p-2">{r.normalized?.shift_type}</td>
                        <td className="p-2 text-destructive">{r.errors.join(" • ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setReport(null); setRows([]); setFileName(""); }}>Descartar</Button>
            <Button onClick={onCommit} disabled={busy || summary.validas === 0}>
              Salvar {summary.validas} linha{summary.validas === 1 ? "" : "s"} válida{summary.validas === 1 ? "" : "s"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "success" | "danger" | "warning" }) {
  const color = tone === "success" ? "text-success" : tone === "danger" ? "text-destructive" : tone === "warning" ? "text-warning" : "text-foreground";
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-xl font-semibold ${color}`}>{value}</div>
    </div>
  );
}

function StatusBadge({ s }: { s: string }) {
  if (s === "valida") return <Badge className="bg-success text-success-foreground">válida</Badge>;
  if (s === "duplicada") return <Badge variant="secondary">duplicada</Badge>;
  if (s === "conflito") return <Badge className="bg-warning text-warning-foreground">conflito</Badge>;
  return <Badge variant="destructive">erro</Badge>;
}
