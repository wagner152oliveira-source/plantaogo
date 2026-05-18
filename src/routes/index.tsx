import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CalendarDays,
  ArrowLeftRight,
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  component: DashboardPage,
});

function DashboardPage() {
  const { data } = useQuery({
    queryKey: ["dashboard", "stats"],
    staleTime: 60_000,
    queryFn: async () => {
      const [{ count: pend }, { count: users }] = await Promise.all([
        supabase
          .from("access_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "pendente"),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("status", "ativo"),
      ]);
      return { pendingRequests: pend ?? 0, activeUsers: users ?? 0 };
    },
  });
  const pendingRequests = data?.pendingRequests ?? 0;
  const activeUsers = data?.activeUsers ?? 0;

  const stats = [
    { label: "Próximos Plantões", value: 0, icon: CalendarDays, color: "text-primary" },
    { label: "Trocas Pendentes", value: 0, icon: ArrowLeftRight, color: "text-warning" },
    {
      label: "Solicitações de Acesso",
      value: pendingRequests,
      icon: CheckCircle2,
      color: "text-info",
    },
    { label: "Profissionais Ativos", value: activeUsers, icon: Users, color: "text-success" },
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
            <p className="text-sm text-muted-foreground text-center py-6">
              Nenhum plantão cadastrado ainda.
            </p>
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
            <p className="text-sm text-muted-foreground text-center py-6">
              Nenhuma solicitação pendente.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
