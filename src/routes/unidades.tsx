import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { Building2 } from "lucide-react";

export const Route = createFileRoute("/unidades")({
  component: UnitsPage,
  head: () => ({ meta: [{ title: "Unidades — PlantãoGo" }] }),
});

function UnitsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Unidades de Saúde</h1>
        <p className="text-muted-foreground text-sm mt-1">Gerencie unidades e suas regras</p>
      </div>
      <Card>
        <CardContent className="p-12 text-center text-muted-foreground">
          <Building2 className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">Nenhuma unidade cadastrada.</p>
        </CardContent>
      </Card>
    </div>
  );
}
