import { Link, createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CalendarDays,
  ArrowLeftRight,
  Users,
  AlertTriangle,
  Activity,
  ArrowUpRight,
  BriefcaseBusiness,
  Megaphone,
  ScanFace,
  RadioTower,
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
      const today = new Date().toISOString().slice(0, 10);
      const [{ count: users }, { count: shifts }, { count: swaps }, { count: openJobs }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id", { count: "exact", head: true })
            .eq("status", "ativo"),
          supabase
            .from("shifts")
            .select("id", { count: "exact", head: true })
            .eq("status", "ativo")
            .gte("shift_date", today),
          supabase
            .from("shift_swap_requests" as any)
            .select("id", { count: "exact", head: true })
            .eq("status", "pendente"),
          supabase
            .from("shift_handoff_requests" as any)
            .select("id", { count: "exact", head: true })
            .eq("status", "aberto"),
        ]);
      return {
        activeUsers: users ?? 0,
        upcomingShifts: shifts ?? 0,
        pendingSwaps: swaps ?? 0,
        openJobs: openJobs ?? 0,
      };
    },
  });
  const activeUsers = data?.activeUsers ?? 0;
  const upcomingShifts = data?.upcomingShifts ?? 0;
  const pendingSwaps = data?.pendingSwaps ?? 0;
  const openJobs = data?.openJobs ?? 0;

  const stats = [
    {
      label: "Próximos Plantões",
      value: upcomingShifts,
      icon: CalendarDays,
      color: "text-primary",
      tone: "bg-primary/10",
    },
    {
      label: "Trocas Pendentes",
      value: pendingSwaps,
      icon: ArrowLeftRight,
      color: "text-warning",
      tone: "bg-warning/15",
    },
    {
      label: "Vagas Abertas",
      value: openJobs,
      icon: BriefcaseBusiness,
      color: "text-info",
      tone: "bg-info/12",
    },
    {
      label: "Profissionais Ativos",
      value: activeUsers,
      icon: Users,
      color: "text-success",
      tone: "bg-success/12",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[1.75rem] bg-primary p-6 text-primary-foreground shadow-[0_26px_65px_-42px_var(--color-primary)] sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <Badge className="mb-4 rounded-full border-white/15 bg-white/12 text-primary-foreground hover:bg-white/16">
              Operação em tempo real
            </Badge>
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              Painel de gestão de plantões
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-primary-foreground/78 sm:text-base">
              Centralize escalas, trocas, presença, relatórios, vagas e comunicação da operação.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="secondary">
              <Link to="/escala">
                Ver escala
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild className="bg-white text-primary hover:bg-white/92">
              <Link to="/relatorios">
                Ver indicadores
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{s.label}</p>
                  <p className="text-3xl font-bold mt-1">{s.value}</p>
                </div>
                <div className={`p-3 rounded-2xl ${s.tone} ${s.color}`}>
                  <s.icon className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Operação do dia
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              <Link
                to="/escala"
                className="flex items-center justify-between rounded-2xl border bg-muted/40 p-4 transition-colors hover:bg-accent"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-primary/10 p-2 text-primary">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Escalas futuras</p>
                    <p className="text-xs text-muted-foreground">
                      Plantões ativos programados a partir de hoje
                    </p>
                  </div>
                </div>
                <span className="text-lg font-bold">{upcomingShifts}</span>
              </Link>
              <Link
                to="/rede-profissionais"
                className="flex items-center justify-between rounded-2xl border bg-muted/40 p-4 transition-colors hover:bg-accent"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-info/12 p-2 text-info">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Rede de profissionais</p>
                    <p className="text-xs text-muted-foreground">
                      Consulta rápida por unidade, conselho e especialidade
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" />
              Pontos de atenção
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Link
                to="/trocas"
                className="flex items-center justify-between rounded-2xl border bg-muted/40 p-4 transition-colors hover:bg-accent"
              >
                <div>
                  <p className="text-sm font-semibold">Trocas pendentes</p>
                  <p className="text-xs text-muted-foreground">Solicitações aguardando resposta</p>
                </div>
                <Badge variant={pendingSwaps > 0 ? "default" : "secondary"}>{pendingSwaps}</Badge>
              </Link>
              <Link
                to="/vagas"
                className="flex items-center justify-between rounded-2xl border bg-muted/40 p-4 transition-colors hover:bg-accent"
              >
                <div>
                  <p className="text-sm font-semibold">Vagas abertas</p>
                  <p className="text-xs text-muted-foreground">Plantões aguardando cobertura</p>
                </div>
                <Badge variant={openJobs > 0 ? "default" : "secondary"}>{openJobs}</Badge>
              </Link>
              <Link
                to="/anuncios"
                className="flex items-center justify-between rounded-2xl border bg-muted/40 p-4 transition-colors hover:bg-accent"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-primary/10 p-2 text-primary">
                    <RadioTower className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Gerenciador de anúncios</p>
                    <p className="text-xs text-muted-foreground">Campanhas internas da operação</p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
