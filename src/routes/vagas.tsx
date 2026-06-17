import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness, CalendarDays, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/vagas")({
  component: JobsPage,
  head: () => ({ meta: [{ title: "Vagas na Saúde - PlantãoGo" }] }),
});

function JobsPage() {
  const query = useQuery({
    queryKey: ["open-health-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shift_handoff_requests" as any)
        .select(
          "id, reason, created_at, status, shift:shifts(id, shift_date, start_time, end_time, sector, shift_type, unit:units(name), collaborator:collaborators(category))",
        )
        .eq("status", "aberto")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return ((data as any[]) ?? []).map((item) => ({
        ...item,
        shift: Array.isArray(item.shift) ? item.shift[0] : item.shift,
      }));
    },
  });

  const items = (query.data as any[]) ?? [];

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[1.75rem] bg-primary p-6 text-primary-foreground sm:p-8">
        <Badge className="mb-4 rounded-full border-white/15 bg-white/12 text-primary-foreground">
          Vagas na saúde
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight">Plantões disponíveis</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/78">
          Encontre oportunidades abertas de repasse e acompanhe plantões que precisam de cobertura.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {query.isLoading ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Carregando vagas...
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center text-muted-foreground">
              <BriefcaseBusiness className="mx-auto mb-3 h-10 w-10 opacity-40" />
              <p className="text-sm">Nenhuma vaga aberta no momento.</p>
            </CardContent>
          </Card>
        ) : (
          items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="success">Aberta</Badge>
                    <Badge variant="outline">
                      {item.shift?.collaborator?.category ?? "Equipe"}
                    </Badge>
                  </div>
                  <h2 className="mt-3 text-lg font-bold">{item.shift?.shift_type ?? "Plantão"}</h2>
                  <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-4 w-4" />
                      {item.shift?.shift_date} · {item.shift?.start_time?.slice(0, 5)}-
                      {item.shift?.end_time?.slice(0, 5)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      {item.shift?.unit?.name} · {item.shift?.sector}
                    </span>
                  </p>
                  {item.reason && (
                    <p className="mt-3 text-sm text-muted-foreground">{item.reason}</p>
                  )}
                </div>
                <Button asChild>
                  <Link to="/trocas">Ver repasses</Link>
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
