import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Megaphone, Send, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  acknowledgeAnnouncement,
  createAnnouncement,
  listAnnouncements,
} from "@/lib/operations.functions";

export const Route = createFileRoute("/avisos")({
  component: AnnouncementsPage,
  head: () => ({ meta: [{ title: "Avisos Oficiais - PlantãoGo" }] }),
});

function AnnouncementsPage() {
  const listFn = useServerFn(listAnnouncements);
  const createFn = useServerFn(createAnnouncement);
  const ackFn = useServerFn(acknowledgeAnnouncement);
  const qc = useQueryClient();
  const [form, setForm] = useState({
    title: "",
    body: "",
    priority: "normal" as "normal" | "importante" | "urgente",
    unitId: "",
  });

  const query = useQuery({
    queryKey: ["announcements"],
    queryFn: () => listFn(),
  });

  const items = (query.data as any)?.items ?? [];
  const units = (query.data as any)?.units ?? [];
  const canCreate = Boolean((query.data as any)?.canCreate);

  async function publish() {
    try {
      await createFn({
        data: {
          title: form.title,
          body: form.body,
          priority: form.priority,
          unitId: form.unitId || null,
          audience: "todos",
        },
      });
      toast.success("Aviso publicado");
      setForm({ title: "", body: "", priority: "normal", unitId: "" });
      await qc.invalidateQueries({ queryKey: ["announcements"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao publicar aviso");
    }
  }

  async function markRead(id: string) {
    await ackFn({ data: { announcementId: id } });
    await qc.invalidateQueries({ queryKey: ["announcements"] });
  }

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[1.75rem] bg-primary p-6 text-primary-foreground sm:p-8">
        <Badge className="mb-4 rounded-full border-white/15 bg-white/12 text-primary-foreground">
          Comunicação centralizada
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight">Avisos oficiais</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/78">
          Publique comunicados rastreáveis por unidade e mantenha a equipe informada dentro da
          plataforma.
        </p>
      </div>

      {canCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Send className="h-4 w-4 text-primary" />
              Novo aviso
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Título do aviso"
            />
            <Textarea
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              placeholder="Mensagem oficial para a equipe"
            />
            <div className="flex flex-wrap gap-2">
              <select
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as any }))}
                className="h-10 rounded-full border bg-card px-4 text-sm font-semibold"
              >
                <option value="normal">Normal</option>
                <option value="importante">Importante</option>
                <option value="urgente">Urgente</option>
              </select>
              <select
                value={form.unitId}
                onChange={(e) => setForm((f) => ({ ...f, unitId: e.target.value }))}
                className="h-10 rounded-full border bg-card px-4 text-sm font-semibold"
              >
                <option value="">Todas as unidades</option>
                {units.map((u: any) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <Button onClick={publish}>
                <Send className="h-4 w-4" />
                Publicar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4">
        {query.isLoading ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Carregando...
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center text-muted-foreground">
              <Megaphone className="mx-auto mb-3 h-10 w-10 opacity-40" />
              <p className="text-sm">Nenhum aviso publicado.</p>
            </CardContent>
          </Card>
        ) : (
          items.map((item: any) => (
            <Card key={item.id}>
              <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        item.priority === "urgente"
                          ? "destructive"
                          : item.priority === "importante"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {item.priority}
                    </Badge>
                    {item.unit?.name && <Badge variant="outline">{item.unit.name}</Badge>}
                    {item.read_at && <Badge variant="success">Lido</Badge>}
                  </div>
                  <h2 className="mt-3 text-lg font-bold">{item.title}</h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                    {item.body}
                  </p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {new Date(item.created_at).toLocaleString("pt-BR")}
                  </p>
                </div>
                {!item.read_at && (
                  <Button variant="outline" onClick={() => markRead(item.id)}>
                    <CheckCircle2 className="h-4 w-4" />
                    Marcar como lido
                  </Button>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
