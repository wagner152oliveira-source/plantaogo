import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Building2, Plus, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { upsertUnit } from "@/lib/access-requests.functions";

export const Route = createFileRoute("/unidades")({
  component: UnitsPage,
  head: () => ({ meta: [{ title: "Unidades — PlantãoGo" }] }),
});

interface Unit { id: string; name: string; address: string | null; active: boolean; }

function UnitsPage() {
  const { roles } = useAuth();
  const isAdmin = roles.includes("admin");
  const [items, setItems] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [form, setForm] = useState({ name: "", address: "", active: true });
  const upsert = useServerFn(upsertUnit);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("units").select("*").order("name");
    setItems((data as Unit[] | null) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  function openNew() { setEditing(null); setForm({ name: "", address: "", active: true }); setOpen(true); }
  function openEdit(u: Unit) { setEditing(u); setForm({ name: u.name, address: u.address ?? "", active: u.active }); setOpen(true); }

  async function save() {
    try {
      await upsert({ data: { id: editing?.id, name: form.name, address: form.address, active: form.active } });
      toast.success("Unidade salva");
      setOpen(false);
      await load();
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Unidades de Saúde</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie unidades e seu status</p>
        </div>
        {isAdmin && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" /> Nova unidade</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? "Editar unidade" : "Nova unidade"}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2"><Label>Nome *</Label><Input value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} /></div>
                <div className="space-y-2"><Label>Endereço</Label><Input value={form.address} onChange={(e) => setForm((s) => ({ ...s, address: e.target.value }))} /></div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="active">Unidade ativa</Label>
                  <Switch id="active" checked={form.active} onCheckedChange={(v) => setForm((s) => ({ ...s, active: v }))} />
                </div>
                <Button onClick={save} className="w-full">Salvar</Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {loading ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Carregando...</CardContent></Card>
      ) : items.length === 0 ? (
        <Card><CardContent className="p-12 text-center text-muted-foreground">
          <Building2 className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">Nenhuma unidade cadastrada.</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((u) => (
            <Card key={u.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{u.name}</p>
                    {u.address && <p className="text-xs text-muted-foreground">{u.address}</p>}
                  </div>
                  <Badge variant={u.active ? "success" : "secondary"}>{u.active ? "Ativa" : "Inativa"}</Badge>
                </div>
                {isAdmin && (
                  <Button size="sm" variant="outline" onClick={() => openEdit(u)}><Pencil className="h-3 w-3 mr-1" /> Editar</Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
