import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Download, Upload, FileSpreadsheet, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { validateShifts, commitShifts } from "@/lib/shifts.functions";
import { listSectors } from "@/lib/sectors.functions";
import {
  parseSpreadsheet,
  downloadTemplate,
  parseMatrixSpreadsheet,
  downloadMatrixTemplate,
  SHIFT_CODE_LABELS,
} from "@/lib/shift-template";
import { toast } from "sonner";

export const Route = createFileRoute("/escala/importar")({
  component: ImportPage,
  head: () => ({ meta: [{ title: "Importar Escala — PlantãoGo" }] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
});

const CATEGORIES = [
  { value: "enfermeiro", label: "Enfermeiro" },
  { value: "tecnico_enfermagem", label: "Técnico de Enfermagem" },
  { value: "medico", label: "Médico" },
  { value: "fisioterapeuta", label: "Fisioterapeuta" },
  { value: "outro", label: "Outro" },
];

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function ImportPage() {
  const { roles, user } = useAuth();
  const canImport = roles.includes("admin") || roles.includes("gestor");
  const [units, setUnits] = useState<{ id: string; name: string }[]>([]);
  const [unitId, setUnitId] = useState<string>("");
  const [mode, setMode] = useState<"flat" | "matrix">("matrix");
  const [fileName, setFileName] = useState<string>("");
  const [rows, setRows] = useState<any[]>([]);
  const [report, setReport] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [defaultCategory, setDefaultCategory] = useState<string>("enfermeiro");
  const [defaultSector, setDefaultSector] = useState<string>("");
  const [matrixInfo, setMatrixInfo] = useState<{
    blocks: number;
    collaborators: number;
    unknown: string[];
  } | null>(null);
  const [sectors, setSectors] = useState<{ id: string; name: string }[]>([]);

  const validateFn = useServerFn(validateShifts);
  const commitFn = useServerFn(commitShifts);
  const listSectorsFn = useServerFn(listSectors);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const isAdmin = roles.includes("admin");
      const q = supabase.from("units").select("id, name").eq("active", true).order("name");
      const { data } = await q;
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
      setDefaultSector("");
      return;
    }
    setDefaultSector("");
    listSectorsFn({ data: { unitId, onlyActive: true } })
      .then((rows: any) => setSectors(rows.map((r: any) => ({ id: r.id, name: r.name }))))
      .catch((e: any) => toast.error(e.message));
  }, [unitId, listSectorsFn]);

  const onFile = async (f: File | null) => {
    if (!f) return;
    setFileName(f.name);
    setReport(null);
    setMatrixInfo(null);
    try {
      if (mode === "matrix") {
        const res = await parseMatrixSpreadsheet(f, {
          year,
          month,
          defaultCategory,
          defaultSector,
        });
        setRows(res.rows);
        setMatrixInfo({
          blocks: res.blocks,
          collaborators: res.totalCollaborators,
          unknown: res.unknownCodes,
        });
        if (!res.rows.length)
          toast.warning("Nenhum plantão extraído. Verifique mês/ano e o formato da planilha.");
        else
          toast.success(
            `${res.rows.length} plantões extraídos de ${res.totalCollaborators} colaboradores`,
          );
      } else {
        const parsed = await parseSpreadsheet(f);
        setRows(parsed);
        toast.success(`${parsed.length} linhas lidas`);
      }
    } catch (e: any) {
      toast.error("Falha ao ler planilha: " + e.message);
    }
  };

  const onValidate = async () => {
    if (!unitId) return toast.error("Selecione a unidade");
    if (!rows.length) return toast.error("Envie uma planilha primeiro");
    setBusy(true);
    try {
      const res = await validateFn({ data: { unitId, fileName, rows } });
      setReport(res);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const onCommit = async () => {
    if (!report) return;
    const valid = report.rows
      .filter((r: any) => r.status === "valida")
      .map((r: any) => r.normalized);
    if (!valid.length) return toast.error("Nenhuma linha válida para salvar");
    setBusy(true);
    try {
      const res = await commitFn({ data: { unitId, source: "planilha", fileName, rows: valid } });
      toast.success(`${res.created} plantões importados`);
      setRows([]);
      setReport(null);
      setFileName("");
      setMatrixInfo(null);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const summary = report?.summary;
  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y - 1, y, y + 1, y + 2];
  }, [now]);

  if (!canImport)
    return (
      <Card>
        <CardContent className="p-8 text-sm text-muted-foreground">Sem permissão.</CardContent>
      </Card>
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Importar Escala</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Importe escalas por planilha — formato matriz mensal (grid de dias) ou linha-a-linha.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Configuração</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs
            value={mode}
            onValueChange={(v) => {
              setMode(v as any);
              setRows([]);
              setReport(null);
              setMatrixInfo(null);
              setFileName("");
            }}
          >
            <TabsList>
              <TabsTrigger value="matrix">Matriz mensal (NOME × dias)</TabsTrigger>
              <TabsTrigger value="flat">Linha a linha</TabsTrigger>
            </TabsList>

            <TabsContent value="matrix" className="space-y-4 pt-4">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label>Unidade</Label>
                  <Select value={unitId} onValueChange={setUnitId}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {units.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Mês</Label>
                  <Select value={String(month)} onValueChange={(v) => setMonth(parseInt(v, 10))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map((m, i) => (
                        <SelectItem key={i} value={String(i + 1)}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Ano</Label>
                  <Select value={String(year)} onValueChange={(v) => setYear(parseInt(v, 10))}>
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
                  <Label>Categoria padrão</Label>
                  <Select value={defaultCategory} onValueChange={setDefaultCategory}>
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
                  <Label>Setor padrão</Label>
                  <Select
                    value={defaultSector}
                    onValueChange={setDefaultSector}
                    disabled={!unitId || sectors.length === 0}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue
                        placeholder={
                          !unitId
                            ? "Escolha a unidade"
                            : sectors.length
                              ? "Selecione o setor"
                              : "Sem setores ativos"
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
                  <p className="text-xs text-muted-foreground mt-1">
                    Usado quando a planilha não traz a coluna SETOR.
                  </p>
                </div>
              </div>

              <div className="rounded-md border bg-muted/30 p-3 text-xs space-y-1">
                <div className="flex items-center gap-1 font-medium text-foreground">
                  <Info className="h-3.5 w-3.5" /> Legenda dos códigos
                </div>
                {Object.entries(SHIFT_CODE_LABELS).map(([k, v]) => (
                  <div key={k}>
                    <Badge variant="outline" className="mr-2 font-mono">
                      {k}
                    </Badge>
                    {v}
                  </div>
                ))}
                <div className="pt-1 text-muted-foreground">
                  A planilha deve conter colunas <strong>NOME</strong>, <strong>CPF</strong>,
                  opcionalmente <strong>COREN</strong>/<strong>SETOR</strong>, e colunas numeradas
                  de 1 a 31 (dias do mês).
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <Button variant="outline" onClick={downloadMatrixTemplate}>
                  <Download className="h-4 w-4 mr-2" />
                  Baixar modelo matriz
                </Button>
                <div className="flex-1 min-w-[260px]">
                  <Label>Planilha (.xlsx ou .csv)</Label>
                  <input
                    type="file"
                    accept=".xlsx,.csv"
                    onChange={(e) => onFile(e.target.files?.[0] ?? null)}
                    className="block mt-1 text-sm file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                  />
                </div>
              </div>

              {matrixInfo && (
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>
                    {matrixInfo.blocks} blocos · {matrixInfo.collaborators} colaboradores ·{" "}
                    {rows.length} plantões expandidos
                  </div>
                  {matrixInfo.unknown.length > 0 && (
                    <div className="text-warning">
                      Códigos não reconhecidos ignorados: {matrixInfo.unknown.join(", ")}
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="flat" className="space-y-4 pt-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label>Unidade</Label>
                  <Select value={unitId} onValueChange={setUnitId}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {units.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button variant="outline" onClick={downloadTemplate}>
                    <Download className="h-4 w-4 mr-2" />
                    Baixar modelo linha a linha
                  </Button>
                </div>
              </div>
              <div>
                <Label>Planilha (.xlsx ou .csv)</Label>
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => onFile(e.target.files?.[0] ?? null)}
                  className="block mt-1 text-sm file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                />
              </div>
            </TabsContent>
          </Tabs>

          {fileName && (
            <div className="text-sm text-muted-foreground">
              <FileSpreadsheet className="h-4 w-4 inline mr-1" />
              {fileName} — {rows.length} linhas prontas
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button onClick={onValidate} disabled={busy || !rows.length || !unitId}>
              <Upload className="h-4 w-4 mr-2" />
              Validar prévia
            </Button>
          </div>
        </CardContent>
      </Card>

      {report && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">2. Prévia</CardTitle>
            </CardHeader>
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
                      <th className="p-2">#</th>
                      <th className="p-2">Status</th>
                      <th className="p-2">CPF</th>
                      <th className="p-2">Nome</th>
                      <th className="p-2">Data</th>
                      <th className="p-2">Horário</th>
                      <th className="p-2">Setor</th>
                      <th className="p-2">Tipo</th>
                      <th className="p-2">Mensagens</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((r: any) => (
                      <tr key={r.index} className="border-t">
                        <td className="p-2">{r.index + 1}</td>
                        <td className="p-2">
                          <StatusBadge s={r.status} />
                        </td>
                        <td className="p-2">{r.normalized?.cpf}</td>
                        <td className="p-2">{r.normalized?.full_name}</td>
                        <td className="p-2 whitespace-nowrap">{r.normalized?.shift_date}</td>
                        <td className="p-2 whitespace-nowrap">
                          {r.normalized?.start_time} – {r.normalized?.end_time}
                        </td>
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
            <Button
              variant="outline"
              onClick={() => {
                setReport(null);
                setRows([]);
                setFileName("");
                setMatrixInfo(null);
              }}
            >
              Descartar
            </Button>
            <Button onClick={onCommit} disabled={busy || summary.validas === 0}>
              Salvar {summary.validas} linha{summary.validas === 1 ? "" : "s"} válida
              {summary.validas === 1 ? "" : "s"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "success" | "danger" | "warning";
}) {
  const color =
    tone === "success"
      ? "text-success"
      : tone === "danger"
        ? "text-destructive"
        : tone === "warning"
          ? "text-warning"
          : "text-foreground";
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
  if (s === "conflito")
    return <Badge className="bg-warning text-warning-foreground">conflito</Badge>;
  return <Badge variant="destructive">erro</Badge>;
}
