import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mockExchanges, mockUsers, mockShifts, mockUnits, STATUS_LABELS } from "@/lib/mock-data";
import { ArrowLeftRight, Check, X, Clock } from "lucide-react";

export const Route = createFileRoute("/_app/trocas")({
  component: ExchangesPage,
  head: () => ({
    meta: [{ title: "Trocas de Plantão — PlantãoGo" }],
  }),
});

const statusVariant: Record<string, "default" | "warning" | "success" | "destructive" | "info" | "secondary"> = {
  solicitada: "warning",
  aceita: "info",
  aprovada: "success",
  recusada: "destructive",
  cancelada: "secondary",
};

function ExchangesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Trocas de Plantão</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie solicitações de troca</p>
        </div>
        <Button>
          <ArrowLeftRight className="h-4 w-4 mr-2" />
          Solicitar Troca
        </Button>
      </div>

      <div className="space-y-4">
        {mockExchanges.map((ex) => {
          const requester = mockUsers.find((u) => u.id === ex.requesterId);
          const candidate = ex.candidateId ? mockUsers.find((u) => u.id === ex.candidateId) : null;
          const originalShift = mockShifts.find((s) => s.id === ex.originalShiftId);
          const unit = originalShift ? mockUnits.find((u) => u.id === originalShift.unitId) : null;

          return (
            <Card key={ex.id}>
              <CardContent className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-3">
                      <Badge variant={statusVariant[ex.status] || "secondary"}>
                        {STATUS_LABELS[ex.status]}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(ex.createdAt + "T12:00:00").toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium">{requester?.name}</span>
                      {candidate && (
                        <>
                          <ArrowLeftRight className="h-3 w-3 text-muted-foreground" />
                          <span className="font-medium">{candidate.name}</span>
                        </>
                      )}
                    </div>
                    {originalShift && (
                      <p className="text-xs text-muted-foreground">
                        {unit?.name} · {new Date(originalShift.date + "T12:00:00").toLocaleDateString("pt-BR")} · {originalShift.startTime} – {originalShift.endTime}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground italic">Motivo: {ex.reason}</p>
                  </div>
                  {(ex.status === "solicitada" || ex.status === "aceita") && (
                    <div className="flex gap-2 shrink-0">
                      {ex.status === "aceita" && (
                        <Button size="sm" variant="default">
                          <Check className="h-3 w-3 mr-1" /> Aprovar
                        </Button>
                      )}
                      <Button size="sm" variant="outline">
                        {ex.status === "solicitada" ? (
                          <><Clock className="h-3 w-3 mr-1" /> Aceitar</>
                        ) : (
                          <><X className="h-3 w-3 mr-1" /> Recusar</>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
