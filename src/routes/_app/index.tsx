import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, ArrowLeftRight, Users, AlertTriangle, Clock, CheckCircle2 } from "lucide-react";
import { mockShifts, mockExchanges, mockUsers, STATUS_LABELS, CATEGORY_LABELS } from "@/lib/mock-data";

export const Route = createFileRoute("/_app/")({
  component: DashboardPage,
});

function DashboardPage() {
  const pendingExchanges = mockExchanges.filter((e) => e.status === "solicitada" || e.status === "aceita");
  const approvedToday = mockExchanges.filter((e) => e.status === "aprovada");
  const activeUsers = mockUsers.filter((u) => u.status === "ativo");
  const upcomingShifts = mockShifts.filter((s) => s.status === "escalado").slice(0, 5);

  const stats = [
    { label: "Próximos Plantões", value: upcomingShifts.length, icon: CalendarDays, color: "text-primary" },
    { label: "Trocas Pendentes", value: pendingExchanges.length, icon: ArrowLeftRight, color: "text-warning" },
    { label: "Trocas Aprovadas", value: approvedToday.length, icon: CheckCircle2, color: "text-success" },
    { label: "Profissionais Ativos", value: activeUsers.length, icon: Users, color: "text-info" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Painel</h1>
        <p className="text-muted-foreground text-sm mt-1">Visão geral da sua escala e trocas</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{s.label}</p>
                  <p className="text-3xl font-bold mt-1">{s.value}</p>
                </div>
                <div className={`p-3 rounded-xl bg-accent ${s.color}`}>
                  <s.icon className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Próximos Plantões
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {upcomingShifts.map((shift) => {
                const user = mockUsers.find((u) => u.id === shift.userId);
                return (
                  <div key={shift.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                    <div>
                      <p className="text-sm font-medium">{user?.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(shift.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" })} · {shift.startTime} – {shift.endTime}
                      </p>
                    </div>
                    <Badge variant="default">{STATUS_LABELS[shift.status]}</Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" />
              Solicitações de Troca
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingExchanges.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhuma solicitação pendente</p>
              ) : (
                pendingExchanges.map((ex) => {
                  const requester = mockUsers.find((u) => u.id === ex.requesterId);
                  const candidate = ex.candidateId ? mockUsers.find((u) => u.id === ex.candidateId) : null;
                  return (
                    <div key={ex.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="text-sm font-medium">{requester?.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {ex.reason} {candidate ? `→ ${candidate.name}` : "· Aguardando candidato"}
                        </p>
                      </div>
                      <Badge variant={ex.status === "aceita" ? "info" : "warning"}>
                        {STATUS_LABELS[ex.status]}
                      </Badge>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
