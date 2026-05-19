import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, KeyRound, Pencil, RefreshCw, Search, Users as UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_LABELS } from "@/lib/mock-data";
import { useAuth } from "@/hooks/use-auth";
import {
  setUserRole,
  setUserUnits,
  updateUserProfile,
  resetUserPassword,
} from "@/lib/access-requests.functions";

export const Route = createFileRoute("/profissionais")({
  component: UsersPage,
  head: () => ({ meta: [{ title: "Profissionais — PlantãoGo" }] }),
});

interface Row {
  id: string;
  full_name: string;
  cpf: string | null;
  category: string | null;
  council: string | null;
  phone: string | null;
  status: string;
}
interface RowExtra extends Row {
  role: string;
  unitIds: string[];
}
type Unit = { id: string; name: string };
type PasswordResult = { email?: string; tempPassword: string; generated?: boolean };

function UsersPage() {
  const { roles } = useAuth();
  const isAdmin = roles.includes("admin");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<RowExtra[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<RowExtra | null>(null);
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    category: "" as string,
    council: "",
    status: "ativo",
    role: "profissional",
    unitIds: [] as string[],
  });

  const updateFn = useServerFn(updateUserProfile);
  const roleFn = useServerFn(setUserRole);
  const unitsFn = useServerFn(setUserUnits);
  const resetPassFn = useServerFn(resetUserPassword);
  const [resetBusy, setResetBusy] = useState(false);
  const [manualPassword, setManualPassword] = useState("");
  const [passwordResult, setPasswordResult] = useState<PasswordResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: profiles }, { data: ur }, { data: uu }, { data: us }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, cpf, category, council, phone, status")
        .order("full_name"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("user_units").select("user_id, unit_id"),
      supabase.from("units").select("id, name").order("name"),
    ]);
    const roleMap = new Map<string, string>();
    (ur ?? []).forEach((r: any) => roleMap.set(r.user_id, r.role));
    const unitMap = new Map<string, string[]>();
    (uu ?? []).forEach((u: any) => {
      const arr = unitMap.get(u.user_id) ?? [];
      arr.push(u.unit_id);
      unitMap.set(u.user_id, arr);
    });
    setRows(
      ((profiles as Row[] | null) ?? []).map((p) => ({
        ...p,
        role: roleMap.get(p.id) ?? "profissional",
        unitIds: unitMap.get(p.id) ?? [],
      })),
    );
    setUnits((us as Unit[] | null) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  function openEdit(u: RowExtra) {
    setEditing(u);
    setManualPassword("");
    setPasswordResult(null);
    setForm({
      full_name: u.full_name,
      phone: u.phone ?? "",
      category: u.category ?? "",
      council: u.council ?? "",
      status: u.status,
      role: u.role,
      unitIds: [...u.unitIds],
    });
  }

  async function save() {
    if (!editing) return;
    try {
      await updateFn({
        data: {
          userId: editing.id,
          full_name: form.full_name,
          phone: form.phone,
          category: (form.category || undefined) as any,
          council: form.council,
          status: form.status as "ativo" | "inativo",
        },
      });
      if (form.role !== editing.role)
        await roleFn({ data: { userId: editing.id, role: form.role as any } });
      await unitsFn({ data: { userId: editing.id, unitIds: form.unitIds } });
      toast.success("Usuário atualizado");
      setEditing(null);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function doResetPassword() {
    if (!editing) return;
    const nextPassword = manualPassword.trim();
    if (nextPassword && nextPassword.length < 6) {
      toast.error("A senha precisa ter pelo menos 6 caracteres");
      return;
    }
    if (
      !confirm(
        nextPassword
          ? `Aplicar a senha informada para ${editing.full_name}?`
          : `Gerar uma nova senha temporária para ${editing.full_name}?`,
      )
    ) {
      return;
    }
    setResetBusy(true);
    try {
      const res = await resetPassFn({
        data: { userId: editing.id, password: nextPassword || undefined },
      });
      setPasswordResult(res);
      setManualPassword("");
      toast.success("Senha alterada");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setResetBusy(false);
    }
  }

  function generateManualPassword() {
    const random = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    setManualPassword(`Pl${random}!`);
    setPasswordResult(null);
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiado`);
    } catch {
      toast.error("Não foi possível copiar automaticamente");
    }
  }

  function toggleUnit(id: string) {
    setForm((s) =>
      s.unitIds.includes(id)
        ? { ...s, unitIds: s.unitIds.filter((x) => x !== id) }
        : { ...s, unitIds: [...s.unitIds, id] },
    );
  }

  const filtered = rows.filter(
    (u) =>
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (u.council ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profissionais</h1>
        <p className="text-muted-foreground text-sm mt-1">Gerencie usuários, perfis e vínculos</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou conselho..."
          className="w-full h-10 pl-10 pr-4 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Carregando...</p>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <UsersIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Nenhum profissional cadastrado.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left p-3 font-medium text-muted-foreground">Nome</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Perfil</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Categoria</th>
                    <th className="text-left p-3 font-medium text-muted-foreground hidden lg:table-cell">
                      Unidades
                    </th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                    {isAdmin && <th className="p-3"></th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr key={u.id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="p-3 font-medium">{u.full_name}</td>
                      <td className="p-3 text-muted-foreground">
                        {u.role === "admin"
                          ? "Super Admin"
                          : u.role === "gestor"
                            ? "Adm. Unidade"
                            : "Profissional"}
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {u.category ? (CATEGORY_LABELS[u.category] ?? u.category) : "—"}
                      </td>
                      <td className="p-3 text-muted-foreground hidden lg:table-cell">
                        {u.unitIds.length === 0
                          ? "—"
                          : u.unitIds
                              .map((id) => units.find((x) => x.id === id)?.name)
                              .filter(Boolean)
                              .join(", ")}
                      </td>
                      <td className="p-3">
                        <Badge variant={u.status === "ativo" ? "success" : "secondary"}>
                          {u.status === "ativo" ? "Ativo" : "Inativo"}
                        </Badge>
                      </td>
                      {isAdmin && (
                        <td className="p-3">
                          <Button size="sm" variant="ghost" onClick={() => openEdit(u)}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar usuário</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={form.full_name}
                onChange={(e) => setForm((s) => ({ ...s, full_name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>CPF</Label>
              <Input value={editing?.cpf ?? "Não informado"} readOnly className="bg-muted/50" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Telefone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Conselho</Label>
                <Input
                  value={form.council}
                  onChange={(e) => setForm((s) => ({ ...s, council: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select
                value={form.category}
                onValueChange={(v) => setForm((s) => ({ ...s, category: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="medico">Médico(a)</SelectItem>
                  <SelectItem value="enfermeiro">Enfermeiro(a)</SelectItem>
                  <SelectItem value="tecnico_enfermagem">Téc. Enfermagem</SelectItem>
                  <SelectItem value="fisioterapeuta">Fisioterapeuta</SelectItem>
                  <SelectItem value="outro">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Perfil de acesso</Label>
                <Select
                  value={form.role}
                  onValueChange={(v) => setForm((s) => ({ ...s, role: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="profissional">Profissional</SelectItem>
                    <SelectItem value="gestor">Adm. Unidade</SelectItem>
                    <SelectItem value="admin">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm((s) => ({ ...s, status: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ativo">Ativo</SelectItem>
                    <SelectItem value="inativo">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Unidades vinculadas</Label>
              <div className="border rounded-lg p-3 space-y-2 max-h-40 overflow-y-auto">
                {units.length === 0 && (
                  <p className="text-xs text-muted-foreground">Nenhuma unidade cadastrada.</p>
                )}
                {units.map((u) => (
                  <label key={u.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={form.unitIds.includes(u.id)}
                      onCheckedChange={() => toggleUnit(u.id)}
                    />
                    <span>{u.name}</span>
                  </label>
                ))}
              </div>
            </div>
            {isAdmin && (
              <div className="rounded-lg border bg-muted/20 p-3 space-y-3">
                <div>
                  <Label>Nova senha manual</Label>
                  <div className="mt-1 flex gap-2">
                    <Input
                      type="text"
                      value={manualPassword}
                      onChange={(e) => {
                        setManualPassword(e.target.value);
                        setPasswordResult(null);
                      }}
                      placeholder="Digite uma senha ou gere automaticamente"
                      autoComplete="new-password"
                    />
                    <Button variant="outline" type="button" onClick={generateManualPassword}>
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Deixe em branco para gerar uma senha temporária. Depois copie e envie
                    manualmente ao usuário.
                  </p>
                </div>
                {passwordResult && (
                  <div className="rounded-md border bg-background p-3 text-sm">
                    <div className="font-medium">Senha pronta para envio manual</div>
                    <div className="mt-2 grid gap-2">
                      <div className="flex items-center justify-between gap-2 rounded border p-2">
                        <span className="truncate text-muted-foreground">
                          {passwordResult.email || "E-mail não informado"}
                        </span>
                        {passwordResult.email && (
                          <Button
                            size="sm"
                            variant="ghost"
                            type="button"
                            onClick={() => copyText(passwordResult.email!, "E-mail")}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 rounded border p-2">
                        <span className="font-mono">{passwordResult.tempPassword}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          type="button"
                          onClick={() => copyText(passwordResult.tempPassword, "Senha")}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex flex-col gap-2 pt-2">
              <Button className="w-full" onClick={save}>
                Salvar alterações
              </Button>
              {isAdmin && (
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={doResetPassword}
                  disabled={resetBusy}
                  type="button"
                >
                  <KeyRound className="h-4 w-4 mr-2" />
                  {resetBusy
                    ? "Alterando..."
                    : manualPassword.trim()
                      ? "Aplicar senha manual"
                      : "Gerar nova senha"}
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
