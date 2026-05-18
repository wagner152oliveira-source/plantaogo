import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserPlus, Check, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_LABELS } from "@/lib/mock-data";
import { approveAccessRequest, rejectAccessRequest } from "@/lib/access-requests.functions";

export const Route = createFileRoute("/solicitacoes")({
  component: RequestsPage,
  head: () => ({ meta: [{ title: "Solicitações de Acesso — PlantãoGo" }] }),
});

interface Request {
  id: string;
  full_name: string;
  email: string;
  cpf: string | null;
  category: string | null;
  specialty: string | null;
  council: string | null;
  phone: string | null;
  reason: string | null;
  status: "pendente" | "aprovada" | "recusada";
  created_at: string;
}

function RequestsPage() {
  const [items, setItems] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [roleChoice, setRoleChoice] = useState<Record<string, "admin" | "gestor" | "profissional">>({});

  const approveFn = useServerFn(approveAccessRequest);
  const rejectFn = useServerFn(rejectAccessRequest);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("access_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error("Erro ao carregar: " + error.message);
    setItems((data as Request[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function approve(r: Request) {
    setBusy(r.id);
    try {
      const role = roleChoice[r.id] ?? "profissional";
      const res = await approveFn({ data: { requestId: r.id, role } });
      toast.success(`Acesso aprovado para ${res.email}. Senha temporária: ${res.tempPassword}`, { duration: 15000 });
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function reject(r: Request) {
    setBusy(r.id);
    try {
      await rejectFn({ data: { requestId: r.id } });
      toast.success("Solicitação recusada");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const pending = items.filter((i) => i.status === "pendente");
  const processed = items.filter((i) => i.status !== "pendente");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Solicitações de Acesso</h1>
        <p className="text-muted-foreground text-sm mt-1">Aprove ou recuse novos profissionais</p>
      </div>

      {loading ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Carregando...</CardContent></Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            <UserPlus className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">Nenhuma solicitação recebida.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Pendentes ({pending.length})
            </h2>
            {pending.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma pendente.</p>
            )}
            {pending.map((r) => (
              <Card key={r.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{r.full_name}</span>
                        <Badge variant="warning">Pendente</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{r.email}{r.phone ? ` · ${r.phone}` : ""}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.category ? CATEGORY_LABELS[r.category] ?? r.category : "Categoria não informada"}
                        {r.specialty ? ` · ${r.specialty}` : ""}
                        {r.council ? ` · ${r.council}` : ""}
                      </p>
                      {r.reason && <p className="text-xs italic text-muted-foreground">"{r.reason}"</p>}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Select
                        value={roleChoice[r.id] ?? "profissional"}
                        onValueChange={(v) => setRoleChoice((s) => ({ ...s, [r.id]: v as "admin" | "gestor" | "profissional" }))}
                      >
                        <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="profissional">Profissional</SelectItem>
                          <SelectItem value="gestor">Gestor</SelectItem>
                          <SelectItem value="admin">Administrador</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button size="sm" onClick={() => approve(r)} disabled={busy === r.id}>
                        <Check className="h-3 w-3 mr-1" /> Aprovar
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => reject(r)} disabled={busy === r.id}>
                        <X className="h-3 w-3 mr-1" /> Recusar
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </section>

          {processed.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Histórico</h2>
              {processed.map((r) => (
                <Card key={r.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{r.full_name} <span className="text-muted-foreground font-normal">· {r.email}</span></p>
                      <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</p>
                    </div>
                    <Badge variant={r.status === "aprovada" ? "success" : "destructive"}>
                      {r.status === "aprovada" ? "Aprovada" : "Recusada"}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
