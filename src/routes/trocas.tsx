import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeftRight } from "lucide-react";

export const Route = createFileRoute("/trocas")({
  component: ExchangesPage,
  head: () => ({ meta: [{ title: "Trocas de Plantão — PlantãoGo" }] }),
});

function ExchangesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Trocas de Plantão</h1>
        <p className="text-muted-foreground text-sm mt-1">Gerencie solicitações de troca</p>
      </div>
      <Card>
        <CardContent className="p-12 text-center text-muted-foreground">
          <ArrowLeftRight className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">Nenhuma solicitação de troca registrada.</p>
        </CardContent>
      </Card>
    </div>
  );
}
