import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { BarChart3, Download, FileSpreadsheet, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getOperationsReport } from "@/lib/operations.functions";

export const Route = createFileRoute("/relatorios")({
  component: ReportsPage,
  head: () => ({ meta: [{ title: "Relatórios e Indicadores - PlantãoGo" }] }),
});

const CATEGORY_RATE: Record<string, number> = {
  medico: 120,
  enfermeiro: 55,
  tecnico_enfermagem: 35,
  fisioterapeuta: 65,
  outro: 45,
};

function money(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function csvEscape(v: unknown) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

function ReportsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [unitId, setUnitId] = useState<string>("");
  const reportFn = useServerFn(getOperationsReport);

  const query = useQuery({
    queryKey: ["operations-report", year, month, unitId],
    queryFn: () => reportFn({ data: { year, month, unitId: unitId || null } }),
  });

  const rows = ((query.data as any)?.byProfessional ?? []).map((r: any) => ({
    ...r,
    value: r.hours * (CATEGORY_RATE[r.category ?? "outro"] ?? CATEGORY_RATE.outro),
  }));
  const totals = (query.data as any)?.totals ?? {};
  const units = (query.data as any)?.units ?? [];
  const estimatedTotal = rows.reduce((sum: number, r: any) => sum + r.value, 0);
  const completionRate = totals.shifts ? Math.round((totals.completed / totals.shifts) * 100) : 0;

  const monthLabel = useMemo(
    () => new Date(year, month, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }),
    [year, month],
  );

  function exportCsv() {
    const header = [
      "Profissional",
      "Categoria",
      "Unidade",
      "Plantões",
      "Horas",
      "Concluídos",
      "Valor estimado",
    ];
    const lines = rows.map((r: any) =>
      [
        r.professional,
        r.category,
        r.unit,
        r.shifts,
        r.hours.toFixed(1),
        r.completed,
        r.value.toFixed(2),
      ]
        .map(csvEscape)
        .join(","),
    );
    const blob = new Blob([[header.map(csvEscape).join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-plantoes-${year}-${String(month + 1).padStart(2, "0")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[1.75rem] bg-primary p-6 text-primary-foreground sm:p-8">
        <Badge className="mb-4 rounded-full border-white/15 bg-white/12 text-primary-foreground">
          Fechamento e produtividade
        </Badge>
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Relatórios e indicadores</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/78">
              Consolide horas, presença, produtividade e valor estimado por profissional.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-10 rounded-full px-4 text-sm font-semibold text-foreground"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i}>
                  {new Date(2026, i, 1).toLocaleDateString("pt-BR", { month: "long" })}
                </option>
              ))}
            </select>
            <input
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              type="number"
              className="h-10 w-28 rounded-full px-4 text-sm font-semibold text-foreground"
            />
            <select
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="h-10 rounded-full px-4 text-sm font-semibold text-foreground"
            >
              <option value="">Todas as unidades</option>
              {units.map((u: any) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Plantões", value: totals.shifts ?? 0, icon: FileSpreadsheet },
          { label: "Horas", value: (totals.hours ?? 0).toFixed(1), icon: BarChart3 },
          { label: "Presença concluída", value: `${completionRate}%`, icon: Users },
          { label: "Valor estimado", value: money(estimatedTotal), icon: Download },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-2xl font-bold">{item.value}</p>
              </div>
              <div className="rounded-2xl bg-primary/10 p-3 text-primary">
                <item.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Fechamento de {monthLabel}</CardTitle>
          <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
            <Download className="h-4 w-4" />
            CSV
          </Button>
        </CardHeader>
        <CardContent>
          {query.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Carregando...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Profissional</TableHead>
                  <TableHead>Unidade</TableHead>
                  <TableHead className="text-right">Plantões</TableHead>
                  <TableHead className="text-right">Horas</TableHead>
                  <TableHead className="text-right">Concluídos</TableHead>
                  <TableHead className="text-right">Valor estimado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r: any) => (
                  <TableRow key={r.collaborator_id}>
                    <TableCell className="font-medium">{r.professional}</TableCell>
                    <TableCell>{r.unit}</TableCell>
                    <TableCell className="text-right">{r.shifts}</TableCell>
                    <TableCell className="text-right">{r.hours.toFixed(1)}</TableCell>
                    <TableCell className="text-right">{r.completed}</TableCell>
                    <TableCell className="text-right font-semibold">{money(r.value)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
