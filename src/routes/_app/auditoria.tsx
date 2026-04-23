import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ClipboardList } from "lucide-react";

export const Route = createFileRoute("/_app/auditoria")({
  component: AuditPage,
  head: () => ({
    meta: [{ title: "Auditoria — PlantãoGo" }],
  }),
});

const mockAudit = [
  { id: "a1", user: "Dr. Carlos Mendes", action: "Solicitou troca de plantão", target: "Plantão 03/05 — UPA Centro", timestamp: "23/04/2026 14:32", type: "troca" },
  { id: "a2", user: "Enf. Mariana Costa", action: "Aprovou troca de plantão", target: "Troca #E3 — Aprovada", timestamp: "23/04/2026 10:15", type: "aprovacao" },
  { id: "a3", user: "Dra. Ana Souza", action: "Aceitou troca de plantão", target: "Troca #E2 — Dr. Carlos Mendes", timestamp: "22/04/2026 18:45", type: "troca" },
  { id: "a4", user: "Admin", action: "Cadastrou novo profissional", target: "Dra. Fernanda Alves", timestamp: "20/04/2026 09:00", type: "cadastro" },
  { id: "a5", user: "Admin", action: "Alterou regras da unidade", target: "Hospital Municipal — Prazo de troca: 48h", timestamp: "18/04/2026 16:20", type: "config" },
  { id: "a6", user: "Enf. Roberto Lima", action: "Solicitou troca de plantão", target: "Plantão 04/05 — Hospital Municipal", timestamp: "18/04/2026 11:00", type: "troca" },
];

const typeVariant: Record<string, "default" | "info" | "success" | "secondary"> = {
  troca: "info",
  aprovacao: "success",
  cadastro: "default",
  config: "secondary",
};

function AuditPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Auditoria</h1>
        <p className="text-muted-foreground text-sm mt-1">Registro de todas as ações do sistema</p>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left p-3 font-medium text-muted-foreground">Data/Hora</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Usuário</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Ação</th>
                  <th className="text-left p-3 font-medium text-muted-foreground hidden md:table-cell">Detalhe</th>
                </tr>
              </thead>
              <tbody>
                {mockAudit.map((a) => (
                  <tr key={a.id} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="p-3 text-muted-foreground whitespace-nowrap">{a.timestamp}</td>
                    <td className="p-3 font-medium">{a.user}</td>
                    <td className="p-3">
                      <Badge variant={typeVariant[a.type] || "secondary"} className="font-normal">
                        {a.action}
                      </Badge>
                    </td>
                    <td className="p-3 text-muted-foreground hidden md:table-cell">{a.target}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
