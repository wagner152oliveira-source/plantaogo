import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mockShifts, mockUsers, mockUnits, STATUS_LABELS, CATEGORY_LABELS } from "@/lib/mock-data";
import { ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/_app/escala")({
  component: SchedulePage,
  head: () => ({
    meta: [{ title: "Escala — PlantãoGo" }],
  }),
});

const statusVariant: Record<string, "default" | "warning" | "success" | "destructive" | "info" | "secondary"> = {
  escalado: "default",
  troca_solicitada: "warning",
  pendente: "info",
  aprovado: "success",
  recusado: "destructive",
};

function SchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedUnit, setSelectedUnit] = useState("all");

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startPad = firstDay.getDay();

  const days: (number | null)[] = [];
  for (let i = 0; i < startPad; i++) days.push(null);
  for (let i = 1; i <= lastDay.getDate(); i++) days.push(i);

  const monthName = currentDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  const filteredShifts = mockShifts.filter((s) => selectedUnit === "all" || s.unitId === selectedUnit);

  function shiftsForDay(day: number) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return filteredShifts.filter((s) => s.date === dateStr);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Escala</h1>
          <p className="text-muted-foreground text-sm mt-1">Visualização mensal dos plantões</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedUnit}
            onChange={(e) => setSelectedUnit(e.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
          >
            <option value="all">Todas as unidades</option>
            {mockUnits.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon" onClick={() => setCurrentDate(new Date(year, month - 1, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <CardTitle className="text-base capitalize">{monthName}</CardTitle>
            <Button variant="ghost" size="icon" onClick={() => setCurrentDate(new Date(year, month + 1, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
              <div key={d} className="bg-muted p-2 text-center text-xs font-medium text-muted-foreground">
                {d}
              </div>
            ))}
            {days.map((day, i) => {
              const shifts = day ? shiftsForDay(day) : [];
              const isToday =
                day === new Date().getDate() &&
                month === new Date().getMonth() &&
                year === new Date().getFullYear();
              return (
                <div
                  key={i}
                  className={`bg-card min-h-[80px] p-1.5 ${isToday ? "ring-2 ring-primary ring-inset" : ""} ${!day ? "bg-muted/30" : ""}`}
                >
                  {day && (
                    <>
                      <span className={`text-xs font-medium ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                        {day}
                      </span>
                      <div className="mt-1 space-y-0.5">
                        {shifts.slice(0, 2).map((s) => {
                          const user = mockUsers.find((u) => u.id === s.userId);
                          return (
                            <div key={s.id} className="text-[10px] leading-tight p-1 rounded bg-accent truncate" title={`${user?.name} · ${s.startTime}-${s.endTime}`}>
                              <span className="font-medium">{user?.name?.split(" ")[0]}</span>
                              <span className="text-muted-foreground ml-1">{s.startTime}</span>
                            </div>
                          );
                        })}
                        {shifts.length > 2 && (
                          <span className="text-[10px] text-muted-foreground">+{shifts.length - 2} mais</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Plantões do Mês</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-3 font-medium text-muted-foreground">Profissional</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Unidade</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Data</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Horário</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredShifts.map((s) => {
                  const user = mockUsers.find((u) => u.id === s.userId);
                  const unit = mockUnits.find((u) => u.id === s.unitId);
                  return (
                    <tr key={s.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="p-3 font-medium">{user?.name}</td>
                      <td className="p-3 text-muted-foreground">{unit?.name}</td>
                      <td className="p-3">{new Date(s.date + "T12:00:00").toLocaleDateString("pt-BR")}</td>
                      <td className="p-3">{s.startTime} – {s.endTime}</td>
                      <td className="p-3">
                        <Badge variant={statusVariant[s.status] || "secondary"}>
                          {STATUS_LABELS[s.status]}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
