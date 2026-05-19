import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeftRight,
  Check,
  X,
  Clock,
  CalendarDays,
  Send,
  Inbox,
  Ban,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import {
  cancelHandoffRequest,
  cancelSwapRequest,
  claimShiftHandoff,
  respondShiftSwap,
  reviewShiftHandoff,
} from "@/lib/swap.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/trocas")({
  component: ExchangesPage,
  head: () => ({ meta: [{ title: "Trocas de Plantão — PlantãoGo" }] }),
});

type SwapRequest = {
  id: string;
  shift_id: string;
  requester_id: string;
  target_id: string;
  status: string;
  reason: string | null;
  response_note: string | null;
  created_at: string;
  responded_at: string | null;
  shift: {
    shift_date: string;
    start_time: string;
    end_time: string;
    sector: string;
    shift_type: string;
    status: string;
    unit: { name: string } | null;
  } | null;
  requester: {
    full_name: string;
    category: string | null;
    avatar_url: string | null;
  } | null;
  target: {
    full_name: string;
    category: string | null;
    avatar_url: string | null;
  } | null;
};

type HandoffRequest = {
  id: string;
  shift_id: string;
  requester_id: string;
  claimed_by_id: string | null;
  status: string;
  reason: string | null;
  claim_note: string | null;
  manager_note: string | null;
  created_at: string;
  claimed_at: string | null;
  decided_at: string | null;
  shift: SwapRequest["shift"];
  requester: SwapRequest["requester"];
  claimed_by: SwapRequest["target"] | null;
};

function initials(name?: string | null) {
  if (!name) return "??";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}

const STATUS_CONFIG: Record<string, { label: string; variant: string; icon: any }> = {
  pendente: { label: "Pendente", variant: "warning", icon: Clock },
  aceita: { label: "Aceita", variant: "success", icon: CheckCircle2 },
  recusada: { label: "Recusada", variant: "destructive", icon: XCircle },
  cancelada: { label: "Cancelada", variant: "secondary", icon: Ban },
};

const HANDOFF_STATUS_CONFIG: Record<string, { label: string; variant: string; icon: any }> = {
  aberto: { label: "Disponível", variant: "success", icon: CheckCircle2 },
  aguardando_aprovacao: { label: "Aguardando gestor", variant: "warning", icon: Clock },
  aprovado: { label: "Aprovado", variant: "success", icon: CheckCircle2 },
  recusado: { label: "Recusado", variant: "destructive", icon: XCircle },
  cancelado: { label: "Cancelado", variant: "secondary", icon: Ban },
};

const CATEGORY_LABELS: Record<string, string> = {
  medico: "Médico(a)",
  enfermeiro: "Enfermeiro(a)",
  tecnico_enfermagem: "Téc. Enfermagem",
  fisioterapeuta: "Fisioterapeuta",
  outro: "Outro",
};

function ExchangesPage() {
  const { user, roles } = useAuth();
  const canManage = roles.includes("admin") || roles.includes("gestor");

  const [tab, setTab] = useState<"recebidas" | "enviadas" | "todas">("recebidas");
  const [items, setItems] = useState<SwapRequest[]>([]);
  const [handoffs, setHandoffs] = useState<HandoffRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [myCollabId, setMyCollabId] = useState<string | null>(null);

  const respondFn = useServerFn(respondShiftSwap);
  const cancelFn = useServerFn(cancelSwapRequest);
  const claimHandoffFn = useServerFn(claimShiftHandoff);
  const reviewHandoffFn = useServerFn(reviewShiftHandoff);
  const cancelHandoffFn = useServerFn(cancelHandoffRequest);

  // Dialog para responder
  const [respondTarget, setRespondTarget] = useState<SwapRequest | null>(null);
  const [respondAccept, setRespondAccept] = useState(true);
  const [respondNote, setRespondNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Dialog para cancelar
  const [cancelTarget, setCancelTarget] = useState<SwapRequest | null>(null);
  const [cancelHandoffTarget, setCancelHandoffTarget] = useState<HandoffRequest | null>(null);

  // Carregar collaborator_id do usuário logado
  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      const { data } = await supabase
        .from("collaborators" as any)
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "ativo")
        .maybeSingle();
      if (data) setMyCollabId((data as any).id);
    })();
  }, [user?.id]);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data, error: swapError }, { data: handoffData, error: handoffError }] =
      await Promise.all([
        supabase
          .from("shift_swap_requests" as any)
          .select(
            "id, shift_id, requester_id, target_id, status, reason, response_note, created_at, responded_at, " +
              "shift:shifts(shift_date, start_time, end_time, sector, shift_type, status, unit:units(name)), " +
              "requester:collaborators!shift_swap_requests_requester_id_fkey(full_name, category, avatar_url), " +
              "target:collaborators!shift_swap_requests_target_id_fkey(full_name, category, avatar_url)",
          )
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("shift_handoff_requests" as any)
          .select(
            "id, shift_id, requester_id, claimed_by_id, status, reason, claim_note, manager_note, created_at, claimed_at, decided_at, " +
              "shift:shifts(shift_date, start_time, end_time, sector, shift_type, status, unit:units(name)), " +
              "requester:collaborators!shift_handoff_requests_requester_id_fkey(full_name, category, avatar_url), " +
              "claimed_by:collaborators!shift_handoff_requests_claimed_by_id_fkey(full_name, category, avatar_url)",
          )
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
    setItems(swapError ? [] : ((data as any) ?? []));
    setHandoffs(handoffError ? [] : ((handoffData as any) ?? []));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredItems = items.filter((item) => {
    if (tab === "todas") return true;
    if (tab === "recebidas") return item.target_id === myCollabId;
    if (tab === "enviadas") return item.requester_id === myCollabId;
    return true;
  });

  const filteredHandoffs = handoffs.filter((item) => {
    if (tab === "todas") return true;
    if (tab === "recebidas") {
      return (
        (item.status === "aberto" && item.requester_id !== myCollabId) ||
        item.claimed_by_id === myCollabId ||
        (canManage && item.status === "aguardando_aprovacao")
      );
    }
    if (tab === "enviadas") return item.requester_id === myCollabId;
    return true;
  });

  const pendingReceived = items.filter(
    (i) => i.target_id === myCollabId && i.status === "pendente",
  ).length;

  const pendingHandoffs = handoffs.filter(
    (i) =>
      (i.status === "aberto" && i.requester_id !== myCollabId) ||
      i.claimed_by_id === myCollabId ||
      (canManage && i.status === "aguardando_aprovacao"),
  ).length;

  async function doRespond() {
    if (!respondTarget) return;
    setBusy(true);
    try {
      await respondFn({
        data: {
          requestId: respondTarget.id,
          accept: respondAccept,
          note: respondNote.trim() || undefined,
        },
      });
      toast.success(respondAccept ? "Troca aceita!" : "Troca recusada");
      setRespondTarget(null);
      setRespondNote("");
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao responder");
    } finally {
      setBusy(false);
    }
  }

  async function doCancel() {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await cancelFn({ data: { requestId: cancelTarget.id } });
      toast.success("Solicitação cancelada");
      setCancelTarget(null);
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao cancelar");
    } finally {
      setBusy(false);
    }
  }

  async function doClaimHandoff(item: HandoffRequest) {
    setBusy(true);
    try {
      await claimHandoffFn({ data: { requestId: item.id } });
      toast.success("Interesse registrado. Agora aguarda aprovação do gestor.");
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao assumir repasse");
    } finally {
      setBusy(false);
    }
  }

  async function doReviewHandoff(item: HandoffRequest, approve: boolean) {
    setBusy(true);
    try {
      await reviewHandoffFn({ data: { requestId: item.id, approve } });
      toast.success(approve ? "Repasse aprovado" : "Repasse recusado");
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao revisar repasse");
    } finally {
      setBusy(false);
    }
  }

  async function doCancelHandoff() {
    if (!cancelHandoffTarget) return;
    setBusy(true);
    try {
      await cancelHandoffFn({ data: { requestId: cancelHandoffTarget.id } });
      toast.success("Repasse cancelado");
      setCancelHandoffTarget(null);
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao cancelar repasse");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Trocas de Plantão</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Gerencie solicitações de troca de plantão
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-md border bg-card p-0.5">
        <Button
          size="sm"
          variant={tab === "recebidas" ? "secondary" : "ghost"}
          onClick={() => setTab("recebidas")}
          className="gap-1.5"
        >
          <Inbox className="h-4 w-4" />
          Recebidas
          {pendingReceived + pendingHandoffs > 0 && (
            <Badge variant="destructive" className="h-5 px-1.5 text-[10px] ml-1">
              {pendingReceived + pendingHandoffs}
            </Badge>
          )}
        </Button>
        <Button
          size="sm"
          variant={tab === "enviadas" ? "secondary" : "ghost"}
          onClick={() => setTab("enviadas")}
          className="gap-1.5"
        >
          <Send className="h-4 w-4" />
          Enviadas
        </Button>
        {canManage && (
          <Button
            size="sm"
            variant={tab === "todas" ? "secondary" : "ghost"}
            onClick={() => setTab("todas")}
            className="gap-1.5"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Todas
          </Button>
        )}
      </div>

      {filteredHandoffs.length > 0 && (
        <div className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold">Repasses de plantão</h2>
            <p className="text-xs text-muted-foreground">
              Plantões que podem ser assumidos por outro profissional da mesma unidade, inclusive em
              outro setor, com aprovação do gestor.
            </p>
          </div>
          {filteredHandoffs.map((item) => {
            const cfg = HANDOFF_STATUS_CONFIG[item.status] ?? HANDOFF_STATUS_CONFIG.aberto;
            const StatusIcon = cfg.icon;
            const isMyRequest = item.requester_id === myCollabId;
            const isClaimedByMe = item.claimed_by_id === myCollabId;
            const canClaim = item.status === "aberto" && !isMyRequest;
            const canReview = canManage && item.status === "aguardando_aprovacao";
            const canCancel =
              isMyRequest && ["aberto", "aguardando_aprovacao"].includes(item.status);

            return (
              <Card
                key={item.id}
                className={cn(
                  "transition-colors",
                  canClaim && "border-success/40 bg-success/5",
                  canReview && "border-warning/50 bg-warning/5",
                )}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={item.requester?.avatar_url ?? undefined} />
                        <AvatarFallback className="text-xs">
                          {initials(item.requester?.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">
                            {item.shift?.shift_date ?? "—"}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {item.shift?.start_time?.slice(0, 5)}–
                            {item.shift?.end_time?.slice(0, 5)}
                          </span>
                          <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                            Repasse
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {item.shift?.sector}
                          {item.shift?.unit?.name ? ` · ${item.shift.unit.name}` : ""}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Origem: {item.requester?.full_name ?? "—"}
                          {item.claimed_by?.full_name
                            ? ` · Interessado: ${item.claimed_by.full_name}`
                            : ""}
                        </div>
                        {isClaimedByMe && (
                          <div className="text-xs font-medium text-primary">
                            Você solicitou assumir este repasse.
                          </div>
                        )}
                        {item.reason && (
                          <div className="text-xs text-muted-foreground italic">
                            "{item.reason}"
                          </div>
                        )}
                        {item.manager_note && (
                          <div className="text-xs text-muted-foreground italic">
                            Gestor: "{item.manager_note}"
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <Badge variant={cfg.variant as any} className="gap-1">
                        <StatusIcon className="h-3 w-3" />
                        {cfg.label}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(item.created_at).toLocaleDateString("pt-BR")}
                      </span>
                      {canClaim && (
                        <Button
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => doClaimHandoff(item)}
                          disabled={busy}
                        >
                          <Check className="h-3 w-3 mr-1" /> Assumir
                        </Button>
                      )}
                      {canReview && (
                        <div className="flex gap-1.5 mt-1">
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => doReviewHandoff(item, true)}
                            disabled={busy}
                          >
                            <Check className="h-3 w-3 mr-1" /> Aprovar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => doReviewHandoff(item, false)}
                            disabled={busy}
                          >
                            <X className="h-3 w-3 mr-1" /> Recusar
                          </Button>
                        </div>
                      )}
                      {canCancel && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-muted-foreground"
                          onClick={() => setCancelHandoffTarget(item)}
                          disabled={busy}
                        >
                          <Ban className="h-3 w-3 mr-1" /> Cancelar
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Lista */}
      {loading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Carregando…
          </CardContent>
        </Card>
      ) : filteredItems.length === 0 && filteredHandoffs.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            <ArrowLeftRight className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">
              {tab === "recebidas"
                ? "Nenhuma solicitação de troca recebida."
                : tab === "enviadas"
                  ? "Nenhuma solicitação de troca enviada."
                  : "Nenhuma solicitação de troca registrada."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const cfg = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.pendente;
            const StatusIcon = cfg.icon;
            const isMyRequest = item.requester_id === myCollabId;
            const isTargetOfRequest = item.target_id === myCollabId;
            const isPending = item.status === "pendente";

            return (
              <Card
                key={item.id}
                className={cn(
                  "transition-colors",
                  isPending && isTargetOfRequest && "border-primary/50 bg-primary/5",
                )}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row gap-4">
                    {/* Profissionais envolvidos */}
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      {/* Solicitante */}
                      <div className="flex flex-col items-center gap-1 min-w-0">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={item.requester?.avatar_url ?? undefined} />
                          <AvatarFallback className="text-xs">
                            {initials(item.requester?.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-[10px] text-muted-foreground text-center truncate max-w-[80px]">
                          {item.requester?.full_name?.split(/\s+/)[0] ?? "—"}
                        </span>
                        {isMyRequest && (
                          <Badge variant="outline" className="text-[9px] h-4 px-1">
                            Você
                          </Badge>
                        )}
                      </div>

                      <ArrowLeftRight className="h-4 w-4 text-muted-foreground shrink-0" />

                      {/* Alvo */}
                      <div className="flex flex-col items-center gap-1 min-w-0">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={item.target?.avatar_url ?? undefined} />
                          <AvatarFallback className="text-xs">
                            {initials(item.target?.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-[10px] text-muted-foreground text-center truncate max-w-[80px]">
                          {item.target?.full_name?.split(/\s+/)[0] ?? "—"}
                        </span>
                        {isTargetOfRequest && (
                          <Badge variant="outline" className="text-[9px] h-4 px-1">
                            Você
                          </Badge>
                        )}
                      </div>

                      {/* Detalhes do plantão */}
                      <div className="ml-3 flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">
                            {item.shift?.shift_date ?? "—"}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {item.shift?.start_time?.slice(0, 5)}–
                            {item.shift?.end_time?.slice(0, 5)}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {item.shift?.sector}
                          {item.shift?.unit?.name ? ` · ${item.shift.unit.name}` : ""}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {CATEGORY_LABELS[item.requester?.category ?? ""] ??
                            item.requester?.category ??
                            "—"}
                          {" · "}
                          {item.shift?.shift_type}
                        </div>
                        {item.reason && (
                          <div className="text-xs text-muted-foreground italic">
                            "{item.reason}"
                          </div>
                        )}
                        {item.response_note && (
                          <div className="text-xs text-muted-foreground italic">
                            Resposta: "{item.response_note}"
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status e ações */}
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <Badge variant={cfg.variant as any} className="gap-1">
                        <StatusIcon className="h-3 w-3" />
                        {cfg.label}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(item.created_at).toLocaleDateString("pt-BR")}
                      </span>

                      {/* Ações */}
                      {isPending && isTargetOfRequest && (
                        <div className="flex gap-1.5 mt-1">
                          <Button
                            size="sm"
                            variant="default"
                            className="h-7 text-xs"
                            onClick={() => {
                              setRespondTarget(item);
                              setRespondAccept(true);
                              setRespondNote("");
                            }}
                          >
                            <Check className="h-3 w-3 mr-1" /> Aceitar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => {
                              setRespondTarget(item);
                              setRespondAccept(false);
                              setRespondNote("");
                            }}
                          >
                            <X className="h-3 w-3 mr-1" /> Recusar
                          </Button>
                        </div>
                      )}
                      {isPending && isMyRequest && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-muted-foreground"
                          onClick={() => setCancelTarget(item)}
                        >
                          <Ban className="h-3 w-3 mr-1" /> Cancelar
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog: Responder */}
      <Dialog open={!!respondTarget} onOpenChange={(o) => !o && setRespondTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{respondAccept ? "Aceitar troca" : "Recusar troca"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {respondTarget && (
              <div className="text-sm text-muted-foreground">
                <p>
                  <strong>{respondTarget.requester?.full_name}</strong> solicita trocar com você o
                  plantão de <strong>{respondTarget.shift?.shift_date}</strong> ·{" "}
                  {respondTarget.shift?.start_time?.slice(0, 5)}–
                  {respondTarget.shift?.end_time?.slice(0, 5)} · {respondTarget.shift?.sector}
                </p>
                {respondAccept && (
                  <p className="mt-2 text-xs font-medium text-primary">
                    Ao aceitar, o plantão será transferido para você automaticamente.
                  </p>
                )}
              </div>
            )}
            <div>
              <Label>Observação (opcional)</Label>
              <Textarea
                value={respondNote}
                onChange={(e) => setRespondNote(e.target.value)}
                rows={2}
                placeholder={
                  respondAccept ? "Ex.: Pode contar comigo!" : "Ex.: Já tenho plantão nesse dia"
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRespondTarget(null)}>
              Voltar
            </Button>
            <Button
              variant={respondAccept ? "default" : "destructive"}
              onClick={doRespond}
              disabled={busy}
            >
              {busy ? "Processando…" : respondAccept ? "Confirmar aceite" : "Confirmar recusa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Cancelar */}
      <Dialog open={!!cancelTarget} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancelar solicitação</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Deseja cancelar a solicitação de troca enviada para{" "}
            <strong>{cancelTarget?.target?.full_name}</strong>?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Voltar
            </Button>
            <Button variant="destructive" onClick={doCancel} disabled={busy}>
              {busy ? "Cancelando…" : "Confirmar cancelamento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancelHandoffTarget} onOpenChange={(o) => !o && setCancelHandoffTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancelar repasse</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Deseja cancelar o repasse do plantão de{" "}
            <strong>{cancelHandoffTarget?.shift?.shift_date}</strong>?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelHandoffTarget(null)}>
              Voltar
            </Button>
            <Button variant="destructive" onClick={doCancelHandoff} disabled={busy}>
              {busy ? "Cancelando…" : "Confirmar cancelamento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
