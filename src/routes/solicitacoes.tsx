import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserPlus, Check, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_LABELS } from "@/lib/mock-data";
import {
  approveAccessRequest,
  rejectAccessRequest,
  resendAccessPassword,
} from "@/lib/access-requests.functions";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/solicitacoes")({
  component: RequestsPage,
  head: () => ({ meta: [{ title: "Solicitações de Acesso - PlantãoGo" }] }),
});

interface Request {
  id: string;
  full_name: string;
  email: string;
  cpf: string | null;
  category: string | null;
  council: string | null;
  phone: string | null;
  reason: string | null;
  unit_id: string | null;
  avatar_url: string | null;
  status: "pendente" | "aprovada" | "recusada";
  created_at: string;
  review_notes: string | null;
}
type Unit = { id: string; name: string };
type Category = "medico" | "enfermeiro" | "tecnico_enfermagem" | "fisioterapeuta" | "outro";

function RequestsPage() {
  const { roles } = useAuth();
  const isAdmin = roles.includes("admin");
  const [items, setItems] = useState<Request[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const [approveOpen, setApproveOpen] = useState<Request | null>(null);
  const [approveForm, setApproveForm] = useState({
    unitId: "",
    category: "" as Category | "",
    role: "profissional" as "admin" | "gestor" | "profissional",
    active: true,
  });

  const [rejectOpen, setRejectOpen] = useState<Request | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const approveFn = useServerFn(approveAccessRequest);
  const rejectFn = useServerFn(rejectAccessRequest);
  const resendPasswordFn = useServerFn(resendAccessPassword);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: reqs }, { data: us }] = await Promise.all([
      supabase.from("access_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("units").select("id,name").eq("active", true).order("name"),
    ]);
    setItems((reqs as Request[] | null) ?? []);
    setUnits((us as Unit[] | null) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  function openApprove(r: Request) {
    setApproveOpen(r);
    setApproveForm({
      unitId: r.unit_id ?? "",
      category: (r.category as Category | null) ?? "",
      role: "profissional",
      active: true,
    });
  }

  async function doApprove() {
    if (!approveOpen) return;
    if (!approveForm.unitId) return toast.error("Selecione a unidade");
    if (!approveForm.category) return toast.error("Selecione a categoria");
    setBusy(approveOpen.id);
    try {
      const res = await approveFn({
        data: {
          requestId: approveOpen.id,
          unitId: approveForm.unitId,
          category: approveForm.category as Category,
          role: approveForm.role,
          active: approveForm.active,
        },
      });
      toast.success(`Aprovado: ${res.email}`, {
        description: res.usedChosenPassword
          ? "Usuário liberado com a senha escolhida na solicitação."
          : "Um e-mail com a senha de acesso foi enviado para o usuário.",
        duration: 8000,
      });
      setApproveOpen(null);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function doReject() {
    if (!rejectOpen) return;
    if (rejectReason.trim().length < 3) return toast.error("Justificativa obrigatória");
    setBusy(rejectOpen.id);
    try {
      await rejectFn({ data: { requestId: rejectOpen.id, notes: rejectReason.trim() } });
      toast.success("Solicitação recusada");
      setRejectOpen(null);
      setRejectReason("");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function doResendPassword(reqId: string) {
    if (
      !confirm(
        "Isso irá gerar uma nova senha temporária e enviar por e-mail para o usuário. Tem certeza?",
      )
    )
      return;
    setBusy(reqId);
    try {
      const res = await resendPasswordFn({ data: { requestId: reqId } });
      toast.success(`Nova senha enviada para: ${res.email}`);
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
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Carregando...
          </CardContent>
        </Card>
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
                <CardContent className="p-5 flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {r.avatar_url && (
                      <img
                        src={r.avatar_url}
                        alt=""
                        className="h-12 w-12 rounded-full object-cover border"
                      />
                    )}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{r.full_name}</span>
                        <Badge variant="warning">Pendente</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {r.email}
                        {r.phone ? ` · ${r.phone}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {r.cpf ? `CPF ${r.cpf}` : "Sem CPF"}
                        {r.category ? ` · ${CATEGORY_LABELS[r.category] ?? r.category}` : ""}
                        {r.council ? ` · ${r.council}` : ""}
                      </p>
                      {r.unit_id && (
                        <p className="text-xs text-muted-foreground">
                          Unidade solicitada: {units.find((u) => u.id === r.unit_id)?.name ?? "-"}
                        </p>
                      )}
                      {r.reason && (
                        <p className="text-xs italic text-muted-foreground">"{r.reason}"</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => openApprove(r)} disabled={busy === r.id}>
                      <Check className="h-3 w-3 mr-1" /> Aprovar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRejectOpen(r)}
                      disabled={busy === r.id}
                    >
                      <X className="h-3 w-3 mr-1" /> Recusar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </section>

          {processed.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Histórico
              </h2>
              {processed.map((r) => (
                <Card key={r.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">
                        {r.full_name}{" "}
                        <span className="text-muted-foreground font-normal">· {r.email}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(r.created_at).toLocaleString("pt-BR")}
                      </p>
                      {r.review_notes && (
                        <p className="text-xs italic text-muted-foreground">
                          Motivo: "{r.review_notes}"
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={r.status === "aprovada" ? "success" : "destructive"}>
                        {r.status === "aprovada" ? "Aprovada" : "Recusada"}
                      </Badge>
                      {r.status === "aprovada" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-xs px-2"
                          onClick={() => doResendPassword(r.id)}
                          disabled={busy === r.id}
                        >
                          {busy === r.id ? "Enviando..." : "Reenviar Senha"}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </section>
          )}
        </>
      )}

      {/* Approve dialog */}
      <Dialog open={!!approveOpen} onOpenChange={(o) => !o && setApproveOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aprovar acesso · {approveOpen?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Unidade *</Label>
              <Select
                value={approveForm.unitId}
                onValueChange={(v) => setApproveForm((s) => ({ ...s, unitId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a unidade" />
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
            <div className="space-y-2">
              <Label>Categoria profissional *</Label>
              <Select
                value={approveForm.category}
                onValueChange={(v) => setApproveForm((s) => ({ ...s, category: v as Category }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a categoria" />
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
            <div className="space-y-2">
              <Label>Perfil de acesso *</Label>
              <Select
                value={approveForm.role}
                onValueChange={(v) => setApproveForm((s) => ({ ...s, role: v as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="profissional">Profissional</SelectItem>
                  {isAdmin && <SelectItem value="gestor">Administrador de Unidade</SelectItem>}
                  {isAdmin && <SelectItem value="admin">Super Administrador</SelectItem>}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="active">Ativar usuário</Label>
              <Switch
                id="active"
                checked={approveForm.active}
                onCheckedChange={(v) => setApproveForm((s) => ({ ...s, active: v }))}
              />
            </div>
            <Button className="w-full" onClick={doApprove} disabled={!!busy}>
              Confirmar aprovação
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog
        open={!!rejectOpen}
        onOpenChange={(o) => {
          if (!o) {
            setRejectOpen(null);
            setRejectReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recusar solicitação · {rejectOpen?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Justificativa *</Label>
              <Textarea
                rows={4}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Descreva o motivo da recusa..."
              />
            </div>
            <Button className="w-full" variant="destructive" onClick={doReject} disabled={!!busy}>
              Confirmar recusa
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
