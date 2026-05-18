import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ClipboardList } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auditoria")({
  component: AuditPage,
  head: () => ({ meta: [{ title: "Auditoria — PlantãoGo" }] }),
});

interface LogRow {
  id: string;
  actor_name: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  details: any;
  created_at: string;
}

const ACTION_LABELS: Record<string, string> = {
  approve_access_request: "Aprovou acesso",
  reject_access_request: "Recusou solicitação",
  create_unit: "Criou unidade",
  update_unit: "Atualizou unidade",
  create_unit_admin: "Criou Adm. Unidade",
  set_user_role: "Alterou perfil de usuário",
  set_user_units: "Vinculou unidades",
  update_user: "Atualizou usuário",
};

function AuditPage() {
  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      setRows((data as LogRow[] | null) ?? []);
      setLoading(false);
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Auditoria</h1>
        <p className="text-muted-foreground text-sm mt-1">Registro de todas as ações do sistema</p>
      </div>
      {loading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Carregando...
          </CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            <ClipboardList className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">Nenhuma ação registrada ainda.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left p-3 font-medium text-muted-foreground">Quando</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Quem</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Ação</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/20 align-top">
                    <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString("pt-BR")}
                    </td>
                    <td className="p-3">{r.actor_name ?? "—"}</td>
                    <td className="p-3">
                      <Badge variant="secondary">{ACTION_LABELS[r.action] ?? r.action}</Badge>
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {r.details && (
                        <pre className="whitespace-pre-wrap break-words font-mono text-[11px]">
                          {JSON.stringify(r.details, null, 0)}
                        </pre>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
