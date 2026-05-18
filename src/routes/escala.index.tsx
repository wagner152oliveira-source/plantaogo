import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Upload, Plus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { cancelShift } from "@/lib/shifts.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/escala/")({
  component: SchedulePage,
  head: () => ({ meta: [{ title: "Escala — PlantãoGo" }] }),
});

type Shift = {
  id: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  shift_type: string;
  sector: string;
  status: string;
  cancel_reason: string | null;
  unit_id: string;
  collaborator: { full_name: string; cpf: string; category: string | null } | null;
  unit: { name: string } | null;
};

function SchedulePage() {
  const { roles } = useAuth();
  const canWrite = roles.includes("admin") || roles.includes("gestor");
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const cancelFn = useServerFn(cancelShift);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("shifts" as any)
      .select("id, shift_date, start_time, end_time, shift_type, sector, status, cancel_reason, unit_id, collaborator:collaborators(full_name, cpf, category), unit:units(name)")
      .order("shift_date", { ascending: true })
      .limit(500);
    setShifts((data as any) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const onCancel = async (id: string) => {
    const reason = window.prompt("Justificativa do cancelamento:");
    if (!reason || reason.trim().length < 3) return;
    try {
      await cancelFn({ data: { shiftId: id, reason: reason.trim() } });
      toast.success("Plantão cancelado");
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Escala</h1>
          <p className="text-muted-foreground text-sm mt-1">Plantões cadastrados</p>
        </div>
        {canWrite && (
          <div className="flex gap-2">
            <Button asChild variant="outline"><Link to="/escala/importar"><Upload className="h-4 w-4 mr-2" />Importar planilha</Link></Button>
            <Button asChild><Link to="/escala/manual"><Plus className="h-4 w-4 mr-2" />Cadastrar plantão</Link></Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Próximos plantões</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Carregando…</p>
          ) : shifts.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Nenhum plantão cadastrado ainda.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-muted-foreground border-b">
                  <tr><th className="py-2 pr-4">Data</th><th className="py-2 pr-4">Horário</th><th className="py-2 pr-4">Profissional</th><th className="py-2 pr-4">Unidade / Setor</th><th className="py-2 pr-4">Tipo</th><th className="py-2 pr-4">Status</th><th></th></tr>
                </thead>
                <tbody>
                  {shifts.map((s) => (
                    <tr key={s.id} className="border-b last:border-b-0">
                      <td className="py-2 pr-4 whitespace-nowrap">{s.shift_date}</td>
                      <td className="py-2 pr-4 whitespace-nowrap">{s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}</td>
                      <td className="py-2 pr-4">{s.collaborator?.full_name ?? "—"}<div className="text-xs text-muted-foreground">{s.collaborator?.cpf}</div></td>
                      <td className="py-2 pr-4">{s.unit?.name}<div className="text-xs text-muted-foreground">{s.sector}</div></td>
                      <td className="py-2 pr-4">{s.shift_type}</td>
                      <td className="py-2 pr-4"><Badge variant={s.status === "ativo" ? "default" : "secondary"}>{s.status}</Badge></td>
                      <td className="py-2 pr-4 text-right">
                        {canWrite && s.status === "ativo" && (
                          <Button size="sm" variant="ghost" onClick={() => onCancel(s.id)}><X className="h-4 w-4" /></Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
