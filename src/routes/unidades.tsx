import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Building2, Plus, Pencil, Settings2, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { upsertUnit } from "@/lib/access-requests.functions";
import { listSectors, upsertSector, deleteSector } from "@/lib/sectors.functions";

export const Route = createFileRoute("/unidades")({
  component: UnitsPage,
  head: () => ({ meta: [{ title: "Unidades — PlantãoGo" }] }),
});

interface Unit {
  id: string;
  name: string;
  address: string | null;
  active: boolean;
}
interface Sector {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
}

function UnitsPage() {
  const { roles, user } = useAuth();
  const isAdmin = roles.includes("admin");
  const isGestor = roles.includes("gestor");
  const [items, setItems] = useState<Unit[]>([]);
  const [allowedUnitIds, setAllowedUnitIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [form, setForm] = useState({ name: "", address: "", active: true });
  const [sectorsUnit, setSectorsUnit] = useState<Unit | null>(null);
  const upsert = useServerFn(upsertUnit);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("units").select("*").order("name");
    setItems((data as Unit[] | null) ?? []);
    if (user && isGestor && !isAdmin) {
      const { data: own } = await supabase
        .from("user_units")
        .select("unit_id")
        .eq("user_id", user.id);
      setAllowedUnitIds(new Set((own ?? []).map((u) => u.unit_id)));
    }
    setLoading(false);
  }, [user, isAdmin, isGestor]);
  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditing(null);
    setForm({ name: "", address: "", active: true });
    setOpen(true);
  }
  function openEdit(u: Unit) {
    setEditing(u);
    setForm({ name: u.name, address: u.address ?? "", active: u.active });
    setOpen(true);
  }

  async function save() {
    try {
      await upsert({
        data: { id: editing?.id, name: form.name, address: form.address, active: form.active },
      });
      toast.success("Unidade salva");
      setOpen(false);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const canManageSectorsOf = (u: Unit) => isAdmin || allowedUnitIds.has(u.id);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Unidades de Saúde</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Gerencie unidades, seu status e setores
          </p>
        </div>
        {isAdmin && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openNew}>
                <Plus className="h-4 w-4 mr-2" /> Nova unidade
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? "Editar unidade" : "Nova unidade"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome *</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Endereço</Label>
                  <Input
                    value={form.address}
                    onChange={(e) => setForm((s) => ({ ...s, address: e.target.value }))}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="active">Unidade ativa</Label>
                  <Switch
                    id="active"
                    checked={form.active}
                    onCheckedChange={(v) => setForm((s) => ({ ...s, active: v }))}
                  />
                </div>
                <Button onClick={save} className="w-full">
                  Salvar
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {loading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Carregando...
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            <Building2 className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">Nenhuma unidade cadastrada.</p>
          </CardContent>
        </Card>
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
                  <Badge variant={u.active ? "success" : "secondary"}>
                    {u.active ? "Ativa" : "Inativa"}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {isAdmin && (
                    <Button size="sm" variant="outline" onClick={() => openEdit(u)}>
                      <Pencil className="h-3 w-3 mr-1" /> Editar
                    </Button>
                  )}
                  {canManageSectorsOf(u) && (
                    <Button size="sm" variant="outline" onClick={() => setSectorsUnit(u)}>
                      <Settings2 className="h-3 w-3 mr-1" /> Setores
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {sectorsUnit && <SectorsDialog unit={sectorsUnit} onClose={() => setSectorsUnit(null)} />}
    </div>
  );
}

function SectorsDialog({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const list = useServerFn(listSectors);
  const upsert = useServerFn(upsertSector);
  const remove = useServerFn(deleteSector);
  const [items, setItems] = useState<Sector[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Sector | null>(null);
  const [form, setForm] = useState({ name: "", description: "", active: true });
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await list({ data: { unitId: unit.id } });
      setItems(rows as Sector[]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [list, unit.id]);

  useEffect(() => {
    reload();
  }, [reload]);

  const startNew = () => {
    setEditing(null);
    setForm({ name: "", description: "", active: true });
  };
  const startEdit = (s: Sector) => {
    setEditing(s);
    setForm({ name: s.name, description: s.description ?? "", active: s.active });
  };

  const save = async () => {
    setBusy(true);
    try {
      await upsert({
        data: {
          id: editing?.id,
          unitId: unit.id,
          name: form.name,
          description: form.description,
          active: form.active,
        },
      });
      toast.success(editing ? "Setor atualizado" : "Setor criado");
      startNew();
      await reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (s: Sector) => {
    try {
      await upsert({
        data: {
          id: s.id,
          unitId: unit.id,
          name: s.name,
          description: s.description,
          active: !s.active,
        },
      });
      await reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onDelete = async (s: Sector) => {
    if (
      !confirm(`Excluir setor "${s.name}"? Esta ação só funciona se não houver plantão vinculado.`)
    )
      return;
    try {
      await remove({ data: { id: s.id } });
      toast.success("Setor excluído");
      if (editing?.id === s.id) startNew();
      await reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Setores — {unit.name}</DialogTitle>
        </DialogHeader>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-3">
            <h3 className="text-sm font-medium">{editing ? "Editar setor" : "Novo setor"}</h3>
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                placeholder="Ex.: Emergência"
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
                maxLength={500}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="sec-active">Ativo</Label>
              <Switch
                id="sec-active"
                checked={form.active}
                onCheckedChange={(v) => setForm((s) => ({ ...s, active: v }))}
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={save} disabled={busy || !form.name.trim()} className="flex-1">
                {editing ? "Salvar alterações" : "Adicionar setor"}
              </Button>
              {editing && (
                <Button variant="outline" onClick={startNew}>
                  Cancelar
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-medium">Setores cadastrados ({items.length})</h3>
            <div className="border rounded-md max-h-[360px] overflow-y-auto">
              {loading ? (
                <p className="p-4 text-xs text-muted-foreground">Carregando...</p>
              ) : items.length === 0 ? (
                <p className="p-4 text-xs text-muted-foreground">
                  Nenhum setor. Use o formulário ao lado.
                </p>
              ) : (
                <ul className="divide-y">
                  {items.map((s) => (
                    <li key={s.id} className="p-2 flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">{s.name}</p>
                          <Badge variant={s.active ? "success" : "secondary"} className="text-xs">
                            {s.active ? "ativo" : "inativo"}
                          </Badge>
                        </div>
                        {s.description && (
                          <p className="text-xs text-muted-foreground truncate">{s.description}</p>
                        )}
                      </div>
                      <Switch checked={s.active} onCheckedChange={() => toggleActive(s)} />
                      <Button size="icon" variant="ghost" onClick={() => startEdit(s)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => onDelete(s)}>
                        <Trash2 className="h-3 w-3 text-destructive" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
