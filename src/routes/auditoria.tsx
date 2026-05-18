import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { ClipboardList } from "lucide-react";

export const Route = createFileRoute("/auditoria")({
  component: AuditPage,
  head: () => ({ meta: [{ title: "Auditoria — PlantãoGo" }] }),
});

function AuditPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Auditoria</h1>
        <p className="text-muted-foreground text-sm mt-1">Registro de todas as ações do sistema</p>
      </div>
      <Card>
        <CardContent className="p-12 text-center text-muted-foreground">
          <ClipboardList className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">Nenhuma ação registrada ainda.</p>
        </CardContent>
      </Card>
    </div>
  );
}
