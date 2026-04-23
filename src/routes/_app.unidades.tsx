import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mockUnits } from "@/lib/mock-data";
import { Plus, Building2, Settings } from "lucide-react";

export const Route = createFileRoute("/_app/unidades")({
  component: UnitsPage,
  head: () => ({
    meta: [{ title: "Unidades — PlantãoGo" }],
  }),
});

function UnitsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Unidades de Saúde</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie unidades e suas regras</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" /> Nova Unidade
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {mockUnits.map((unit) => (
          <Card key={unit.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-primary/10">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">{unit.name}</h3>
                    <Badge variant="secondary" className="mt-1">{unit.type.toUpperCase()}</Badge>
                  </div>
                </div>
                <Button variant="ghost" size="icon">
                  <Settings className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground">Descanso mínimo</p>
                  <p className="font-semibold mt-0.5">{unit.minRestHours}h</p>
                </div>
                <div className="p-2 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground">Carga semanal máx.</p>
                  <p className="font-semibold mt-0.5">{unit.maxWeeklyHours}h</p>
                </div>
                <div className="p-2 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground">Prazo de troca</p>
                  <p className="font-semibold mt-0.5">{unit.exchangeDeadlineHours}h antes</p>
                </div>
                <div className="p-2 rounded-lg bg-muted/50">
                  <p className="text-muted-foreground">Aprovação gestor</p>
                  <p className="font-semibold mt-0.5">{unit.requiresManagerApproval ? "Sim" : "Não"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
