import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Building2, Users, UserPlus, ClipboardList, ShieldCheck, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { createUnitAdmin } from "@/lib/access-requests.functions";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  head: () => ({ meta: [{ title: "Super Admin — PlantãoGo" }] }),
});

function AdminPage() {
  const { roles, loading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ units: 0, pending: 0, users: 0, admins: 0 });
  const [units, setUnits] = useState<{ id: string; name: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", cpf: "", phone: "", unitId: "" });
  const createAdmin = useServerFn(createUnitAdmin);

  useEffect(() => {
    if (!loading && !roles.includes("admin")) navigate({ to: "/" });
  }, [loading, roles, navigate]);

  useEffect(() => {
    (async () => {
      const [u, p, pr, ur] = await Promise.all([
        supabase.from("units").select("id,name").order("name"),
        supabase
          .from("access_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "pendente"),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("user_roles").select("role"),
      ]);
      setUnits((u.data as any) ?? []);
      setStats({
        units: u.data?.length ?? 0,
        pending: p.count ?? 0,
        users: pr.count ?? 0,
        admins: (ur.data ?? []).filter((r: any) => r.role === "gestor" || r.role === "admin")
          .length,
      });
    })();
  }, []);

  async function submitAdmin() {
    if (!form.unitId) return toast.error("Selecione a unidade");
    try {
      const res = await createAdmin({ data: form });
      toast.success(`Admin criado: ${res.email}`, { 
        description: "Um e-mail com a senha de acesso foi enviado para o usuário.",
        duration: 8000 
      });
      setOpen(false);
      setForm({ full_name: "", email: "", cpf: "", phone: "", unitId: "" });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Carregando...</p>;
  if (!roles.includes("admin")) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Painel do Super Administrador</h1>
          <p className="text-muted-foreground text-sm">Governança centralizada do sistema</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Building2} label="Unidades" value={stats.units} />
        <StatCard icon={UserPlus} label="Solicitações pendentes" value={stats.pending} />
        <StatCard icon={Users} label="Usuários cadastrados" value={stats.users} />
        <StatCard icon={ShieldCheck} label="Administradores" value={stats.admins} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ações rápidas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/unidades">
                <Building2 className="h-4 w-4 mr-2" /> Gerenciar unidades
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/solicitacoes">
                <UserPlus className="h-4 w-4 mr-2" /> Solicitações de acesso
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/profissionais">
                <Users className="h-4 w-4 mr-2" /> Gestão de usuários
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/auditoria">
                <ClipboardList className="h-4 w-4 mr-2" /> Logs de auditoria
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Criar Administrador de Unidade</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              Apenas o Super Administrador pode criar gestores de unidade.
            </p>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" /> Novo Adm. de Unidade
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Criar Administrador de Unidade</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label>Nome completo *</Label>
                    <Input
                      value={form.full_name}
                      onChange={(e) => setForm((s) => ({ ...s, full_name: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>E-mail *</Label>
                    <Input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>CPF *</Label>
                      <Input
                        value={form.cpf}
                        onChange={(e) => setForm((s) => ({ ...s, cpf: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Telefone</Label>
                      <Input
                        value={form.phone}
                        onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Unidade vinculada *</Label>
                    <Select
                      value={form.unitId}
                      onValueChange={(v) => setForm((s) => ({ ...s, unitId: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {units.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button className="w-full" onClick={submitAdmin}>
                    Criar administrador
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: any; label: string; value: number }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
        </div>
        <Icon className="h-8 w-8 text-primary/60" />
      </CardContent>
    </Card>
  );
}
