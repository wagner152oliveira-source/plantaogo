import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarDays } from "lucide-react";

export const Route = createFileRoute("/escala")({
  component: SchedulePage,
  head: () => ({ meta: [{ title: "Escala — PlantãoGo" }] }),
});

function SchedulePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Escala</h1>
        <p className="text-muted-foreground text-sm mt-1">Visualização mensal dos plantões</p>
      </div>
      <Card>
        <CardContent className="p-12 text-center text-muted-foreground">
          <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">Nenhum plantão cadastrado ainda.</p>
        </CardContent>
      </Card>
    </div>
  );
}
