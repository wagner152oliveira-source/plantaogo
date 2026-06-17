import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  CalendarDays,
  Upload,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  List,
  LayoutGrid,
  Trash2,
  ArrowLeftRight,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { cancelShift, bulkDeleteShifts, getShiftsList } from "@/lib/shifts.functions";
import { requestShiftHandoff, requestShiftSwap, getSwapCandidatesList } from "@/lib/swap.functions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
  notes: string | null;
  unit_id: string;
  collaborator_id: string;
  collaborator: {
    full_name: string;
    cpf: string;
    category: string | null;
    avatar_url: string | null;
    user_id: string | null;
  } | null;
  unit: { name: string } | null;
};

const LOAD_TIMEOUT_MS = 10000;

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function initials(name?: string | null) {
  if (!name) return "??";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}
function maskCpf(cpf?: string | null) {
  if (!cpf) return "—";
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.***.***-${d.slice(9)}`;
}
function durationHours(start: string, end: string) {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  let mins = eh * 60 + em - (sh * 60 + sm);
  if (mins <= 0) mins += 24 * 60;
  return Math.round(mins / 60);
}
function durationBadgeClass(h: number) {
  if (h <= 6) return "bg-info/15 text-info border-info/30";
  if (h <= 12) return "bg-warning/15 text-warning border-warning/30";
  return "bg-primary/15 text-primary border-primary/30";
}

function isDaytime(start: string) {
  const h = parseInt(start.slice(0, 2), 10);
  return h >= 6 && h < 18;
}

function isUserShift(shift: Shift, userId?: string | null) {
  return Boolean(userId && shift.collaborator?.user_id === userId);
}

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function isPastShift(shift: Shift) {
  return shift.shift_date < todayIso();
}

function SchedulePage() {
  const { roles, user } = useAuth();
  const currentUserId = user?.id;
  const canWrite = roles.includes("admin") || roles.includes("gestor");
  const isProfessional = !canWrite;
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const cancelFn = useServerFn(cancelShift);
  const swapFn = useServerFn(requestShiftSwap);
  const handoffFn = useServerFn(requestShiftHandoff);

  // Collaborator profile do usuário logado (para auto-filtro de profissional)
  const [myCollab, setMyCollab] = useState<{
    id: string;
    category: string | null;
    unit_id: string | null;
    unit_name: string | null;
  } | null>(null);

  const today = new Date();
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth()); // 0-based

  // Filters
  const [fUnit, setFUnit] = useState<string>("all");
  const [fSector, setFSector] = useState<string>("all");
  const [fCategory, setFCategory] = useState<string>("all");
  const [fProfessional, setFProfessional] = useState<string>("");
  const [fType, setFType] = useState<string>("all");
  const [fStatus, setFStatus] = useState<string>("all");

  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  // Cancel dialog
  const [cancelTarget, setCancelTarget] = useState<Shift | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  // Bulk delete dialog
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCollabs, setBulkCollabs] = useState<string[]>([]);
  const [bulkMode, setBulkMode] = useState<"delete" | "cancel">("delete");
  const [bulkReason, setBulkReason] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const cancelFnRpc = useServerFn(cancelShift);
  const bulkFn = useServerFn(bulkDeleteShifts);

  // Troca de plantão
  type SwapCandidate = {
    id: string;
    full_name: string;
    category: string | null;
    avatar_url: string | null;
    unit_id: string | null;
    unit_name: string | null;
    available: boolean;
    conflict?: { start_time: string; end_time: string; sector: string };
  };
  const [swapTarget, setSwapTarget] = useState<Shift | null>(null);
  const [swapList, setSwapList] = useState<SwapCandidate[]>([]);
  const [swapLoading, setSwapLoading] = useState(false);
  const [handoffTarget, setHandoffTarget] = useState<Shift | null>(null);
  const [handoffReason, setHandoffReason] = useState("");
  const [handoffBusy, setHandoffBusy] = useState(false);

  const getShiftsFn = useServerFn(getShiftsList);
  const getSwapCandidatesFn = useServerFn(getSwapCandidatesList);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await Promise.race([
        getShiftsFn({ data: { year, month } }),
        new Promise<never>((_, reject) =>
          window.setTimeout(
            () => reject(new Error("A consulta demorou mais que o esperado.")),
            LOAD_TIMEOUT_MS,
          ),
        ),
      ]);
      setShifts((data as any) ?? []);
    } catch (e: any) {
      const message =
        e?.message ??
        "Nao foi possivel carregar a escala. Verifique sua conexao e tente novamente.";
      setShifts([]);
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [getShiftsFn, month, year]);
  // Carregar perfil do profissional logado para auto-filtro
  useEffect(() => {
    if (!currentUserId) return;
    (async () => {
      const { data } = await supabase
        .from("collaborators" as any)
        .select("id, category, unit_id, unit:units(name)")
        .eq("user_id", currentUserId)
        .eq("status", "ativo")
        .maybeSingle();
      if (data) {
        setMyCollab({
          id: (data as any).id,
          category: (data as any).category,
          unit_id: (data as any).unit_id,
          unit_name: (data as any).unit?.name ?? null,
        });
        // Auto-aplicar filtro para profissionais
        if (isProfessional) {
          if ((data as any).unit_id) setFUnit((data as any).unit_id);
          if ((data as any).category) setFCategory((data as any).category);
        }
      }
    })();
  }, [currentUserId, isProfessional]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmCancel = async () => {
    if (!cancelTarget || cancelReason.trim().length < 3) {
      toast.error("Informe uma justificativa (mín. 3 caracteres)");
      return;
    }
    setCancelling(true);
    try {
      await cancelFnRpc({ data: { shiftId: cancelTarget.id, reason: cancelReason.trim() } });
      toast.success("Plantão cancelado");
      setCancelTarget(null);
      setCancelReason("");
      setSelectedShift(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCancelling(false);
    }
  };

  const openSwap = async (shift: Shift) => {
    setSwapTarget(shift);
    setSwapList([]);
    setSwapLoading(true);
    try {
      const rawList = await getSwapCandidatesFn({ data: { shiftId: shift.id } });
      const list = rawList as SwapCandidate[];
      setSwapList(list);
      // Mesma unidade primeiro, depois disponíveis, depois alfabético
      list.sort(
        (a, b) =>
          Number(b.unit_id === shift.unit_id) - Number(a.unit_id === shift.unit_id) ||
          Number(b.available) - Number(a.available) ||
          a.full_name.localeCompare(b.full_name),
      );
      setSwapList(list);
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao carregar profissionais");
    } finally {
      setSwapLoading(false);
    }
  };

  const [swapBusy, setSwapBusy] = useState(false);
  const requestSwap = async (candidate: SwapCandidate) => {
    if (!swapTarget) return;
    setSwapBusy(true);
    try {
      await swapFn({
        data: {
          shiftId: swapTarget.id,
          targetId: candidate.id,
        },
      });
      toast.success(
        canWrite
          ? `Plantão trocado para ${candidate.full_name}`
          : `Solicitação de troca enviada para ${candidate.full_name}`,
      );
      setSwapTarget(null);
      setSelectedShift(null);
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao solicitar troca");
    } finally {
      setSwapBusy(false);
    }
  };

  const requestHandoff = async () => {
    if (!handoffTarget) return;
    setHandoffBusy(true);
    try {
      await handoffFn({
        data: {
          shiftId: handoffTarget.id,
          reason: handoffReason.trim() || undefined,
        },
      });
      toast.success("Repasse publicado para aprovação do gestor");
      setHandoffTarget(null);
      setHandoffReason("");
      setSelectedShift(null);
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao criar repasse");
    } finally {
      setHandoffBusy(false);
    }
  };

  const monthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const monthEnd = `${year}-${String(month + 1).padStart(2, "0")}-${String(new Date(year, month + 1, 0).getDate()).padStart(2, "0")}`;

  const runBulk = async () => {
    if (bulkCollabs.length === 0) {
      toast.error("Selecione ao menos um colaborador");
      return;
    }
    if (bulkMode === "cancel" && bulkReason.trim().length < 3) {
      toast.error("Justificativa obrigatória");
      return;
    }
    setBulkBusy(true);
    try {
      const res = await bulkFn({
        data: {
          collaboratorIds: bulkCollabs,
          unitId: fUnit !== "all" ? fUnit : undefined,
          dateFrom: monthStart,
          dateTo: monthEnd,
          mode: bulkMode,
          reason: bulkMode === "cancel" ? bulkReason.trim() : undefined,
        },
      });
      toast.success(
        `${res.affected} plantão(ões) ${bulkMode === "delete" ? "excluído(s)" : "cancelado(s)"}`,
      );
      setBulkOpen(false);
      setBulkCollabs([]);
      setBulkReason("");
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBulkBusy(false);
    }
  };

  // Filter options derived from current shifts
  const units = useMemo(
    () =>
      Array.from(
        new Map(shifts.filter((s) => s.unit).map((s) => [s.unit_id, s.unit!.name])).entries(),
      ),
    [shifts],
  );
  const sectors = useMemo(
    () => Array.from(new Set(shifts.map((s) => s.sector).filter(Boolean))),
    [shifts],
  );
  const categories = useMemo(
    () =>
      Array.from(new Set(shifts.map((s) => s.collaborator?.category).filter(Boolean) as string[])),
    [shifts],
  );
  const types = useMemo(
    () => Array.from(new Set(shifts.map((s) => s.shift_type).filter(Boolean))),
    [shifts],
  );

  const filtered = useMemo(
    () =>
      shifts.filter((s) => {
        if (fUnit !== "all" && s.unit_id !== fUnit) return false;
        if (fSector !== "all" && s.sector !== fSector) return false;
        if (fCategory !== "all" && s.collaborator?.category !== fCategory) return false;
        if (fType !== "all" && s.shift_type !== fType) return false;
        if (fStatus !== "all" && s.status !== fStatus) return false;
        if (
          fProfessional.trim() &&
          !(s.collaborator?.full_name ?? "")
            .toLowerCase()
            .includes(fProfessional.trim().toLowerCase())
        )
          return false;
        return true;
      }),
    [shifts, fUnit, fSector, fCategory, fType, fStatus, fProfessional],
  );

  // Group by date (YYYY-MM-DD) — merge night-shift segments that cross midnight
  const byDate = useMemo(() => {
    const m = new Map<string, Shift[]>();
    filtered.forEach((s) => {
      // Plantões cancelados não devem aparecer no calendário
      if (s.status === "cancelado") return;
      // Plantões que iniciam de madrugada (00h–05h59) são continuação do plantão
      // noturno do dia anterior — atribuir ao dia de início real (D-1).
      const h = parseInt(s.start_time.slice(0, 2), 10);
      let key = s.shift_date;
      if (h < 6) {
        const d = new Date(s.shift_date + "T00:00:00");
        d.setDate(d.getDate() - 1);
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      }
      const arr = m.get(key) ?? [];
      arr.push(s);
      m.set(key, arr);
    });
    // Mescla segmentos do mesmo colaborador no mesmo dia (ex.: 19:00–23:59 + 00:00–07:00 -> 19:00–07:00)
    // Mantém turnos diurnos intactos; só funde quando há ao menos um segmento noturno.
    const mergeKey = (s: Shift) => `${s.collaborator_id}|${s.unit_id}|${s.sector}|${s.shift_type}`;
    const maxOf = (a: string, b: string) => (a > b ? a : b);
    const merged = new Map<string, Shift[]>();
    m.forEach((list, date) => {
      const groups = new Map<string, Shift[]>();
      const order: string[] = [];
      list.forEach((s) => {
        const k = mergeKey(s);
        if (!groups.has(k)) {
          groups.set(k, []);
          order.push(k);
        }
        groups.get(k)!.push(s);
      });
      const out: Shift[] = [];
      order.forEach((k) => {
        const segs = groups.get(k)!;
        if (segs.length === 1) {
          out.push(segs[0]);
          return;
        }
        const hasNight = segs.some(
          (x) => !isDaytime(x.start_time) || parseInt(x.start_time.slice(0, 2), 10) < 6,
        );
        if (!hasNight) {
          segs.forEach((x) => out.push(x));
          return;
        }
        // pick the segment whose start is "evening" (>=18) as anchor; fall back to earliest by clock
        const evening = segs.filter((x) => parseInt(x.start_time.slice(0, 2), 10) >= 18);
        const morning = segs.filter((x) => parseInt(x.start_time.slice(0, 2), 10) < 12);
        const startSeg = evening.length
          ? evening.reduce((a, b) => (a.start_time < b.start_time ? a : b))
          : segs.reduce((a, b) => (a.start_time < b.start_time ? a : b));
        const endSeg = morning.length
          ? morning.reduce((a, b) => (a.end_time > b.end_time ? a : b))
          : segs.reduce((a, b) => (maxOf(a.end_time, b.end_time) === a.end_time ? a : b));
        out.push({ ...startSeg, start_time: startSeg.start_time, end_time: endSeg.end_time });
      });
      merged.set(date, out);
    });
    return merged;
  }, [filtered]);

  // Build calendar grid
  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay(); // 0..6
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: { date: Date | null; key: string }[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push({ date: null, key: `e${i}` });
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    cells.push({ date: dt, key: dt.toISOString().slice(0, 10) });
  }
  while (cells.length % 7 !== 0) cells.push({ date: null, key: `t${cells.length}` });

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else setMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else setMonth((m) => m + 1);
  };

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold">Escala</h1>
            <p className="text-muted-foreground text-sm mt-1">Visualização mensal dos plantões</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <div className="inline-flex rounded-md border bg-card p-0.5">
              <Button
                size="sm"
                variant={view === "calendar" ? "secondary" : "ghost"}
                onClick={() => setView("calendar")}
              >
                <LayoutGrid className="h-4 w-4 mr-1" /> Calendário
              </Button>
              <Button
                size="sm"
                variant={view === "list" ? "secondary" : "ghost"}
                onClick={() => setView("list")}
              >
                <List className="h-4 w-4 mr-1" /> Lista
              </Button>
            </div>
            {canWrite && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setBulkOpen(true);
                    setBulkCollabs([]);
                    setBulkReason("");
                    setBulkMode("delete");
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Excluir em massa
                </Button>
                <Button asChild variant="outline">
                  <Link to="/escala/importar">
                    <Upload className="h-4 w-4 mr-2" />
                    Importar
                  </Link>
                </Button>
                <Button asChild>
                  <Link to="/escala/manual">
                    <Plus className="h-4 w-4 mr-2" />
                    Cadastrar
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Filtros */}
        <Card>
          <CardContent className="pt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <Select value={fUnit} onValueChange={setFUnit} disabled={isProfessional}>
              <SelectTrigger>
                <SelectValue placeholder="Unidade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas unidades</SelectItem>
                {units.map(([id, name]) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={fSector} onValueChange={setFSector}>
              <SelectTrigger>
                <SelectValue placeholder="Setor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos setores</SelectItem>
                {sectors.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={fCategory} onValueChange={setFCategory} disabled={isProfessional}>
              <SelectTrigger>
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas categorias</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={fType} onValueChange={setFType}>
              <SelectTrigger>
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos tipos</SelectItem>
                {types.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={fStatus} onValueChange={setFStatus}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos status</SelectItem>
                <SelectItem value="ativo">Ativo</SelectItem>
                <SelectItem value="cancelado">Cancelado</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder="Profissional…"
              value={fProfessional}
              onChange={(e) => setFProfessional(e.target.value)}
            />
          </CardContent>
        </Card>

        {/* Navegação de mês */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <div className="flex items-center gap-2">
              <Button size="icon" variant="outline" onClick={prevMonth}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="outline" onClick={nextMonth}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setYear(today.getFullYear());
                  setMonth(today.getMonth());
                }}
              >
                Hoje
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                <SelectTrigger className="w-[100px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 7 }, (_, i) => today.getFullYear() - 2 + i).map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <CardTitle className="text-base hidden md:block">
              {MONTHS[month]} {year}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Carregando…</p>
            ) : loadError ? (
              <div className="flex min-h-[140px] flex-col items-center justify-center gap-3 text-center">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Nao foi possivel carregar a escala.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{loadError}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => void load()}>
                  Tentar novamente
                </Button>
              </div>
            ) : view === "calendar" ? (
              <>
                {/* Desktop grid */}
                <div className="hidden md:block">
                  <div className="grid grid-cols-7 gap-px bg-border rounded-md overflow-hidden text-xs">
                    {WEEKDAYS.map((w) => (
                      <div
                        key={w}
                        className="bg-muted/50 py-2 text-center font-medium text-muted-foreground"
                      >
                        {w}
                      </div>
                    ))}
                    {cells.map((c) => {
                      if (!c.date)
                        return <div key={c.key} className="bg-background min-h-[120px]" />;
                      const iso = `${c.date.getFullYear()}-${String(c.date.getMonth() + 1).padStart(2, "0")}-${String(c.date.getDate()).padStart(2, "0")}`;
                      const dayShifts = byDate.get(iso) ?? [];
                      const isToday = c.date.toDateString() === today.toDateString();
                      const hasCurrentUserShift = dayShifts.some((s) =>
                        isUserShift(s, currentUserId),
                      );
                      const max = 2;
                      const diurnos = dayShifts.filter((s) => isDaytime(s.start_time));
                      const noturnos = dayShifts.filter((s) => !isDaytime(s.start_time));
                      return (
                        <div
                          key={c.key}
                          className={cn(
                            "bg-background min-h-[140px] p-1.5 flex flex-col gap-1",
                            hasCurrentUserShift && "bg-primary/5 ring-2 ring-primary/50 ring-inset",
                            isToday && "ring-2 ring-primary ring-inset",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={cn(
                                "text-xs font-medium",
                                (isToday || hasCurrentUserShift) && "text-primary",
                              )}
                            >
                              {c.date.getDate()}
                            </span>
                            {dayShifts.length > 0 && (
                              <Badge
                                variant={hasCurrentUserShift ? "default" : "secondary"}
                                className="h-4 px-1.5 text-[10px]"
                              >
                                {hasCurrentUserShift ? "Meu" : dayShifts.length}
                              </Badge>
                            )}
                          </div>
                          <ShiftGroup
                            label="Diurno"
                            icon="☀"
                            tone="warning"
                            shifts={diurnos}
                            max={max}
                            currentUserId={currentUserId}
                            onPick={(s) => setSelectedShift(s)}
                            onMore={() => setExpandedDay(iso)}
                          />
                          <ShiftGroup
                            label="Noturno"
                            icon="☾"
                            tone="info"
                            shifts={noturnos}
                            max={max}
                            currentUserId={currentUserId}
                            onPick={(s) => setSelectedShift(s)}
                            onMore={() => setExpandedDay(iso)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
                {/* Mobile list per day */}
                <div className="md:hidden space-y-2">
                  {cells
                    .filter((c) => c.date && (byDate.get(c.key)?.length ?? 0) > 0)
                    .map((c) => {
                      const dayShifts = byDate.get(c.key) ?? [];
                      const isToday = c.date!.toDateString() === today.toDateString();
                      const hasCurrentUserShift = dayShifts.some((s) =>
                        isUserShift(s, currentUserId),
                      );
                      const diurnos = dayShifts.filter((s) => isDaytime(s.start_time));
                      const noturnos = dayShifts.filter((s) => !isDaytime(s.start_time));
                      return (
                        <div
                          key={c.key}
                          className={cn(
                            "border rounded-md p-3",
                            isToday && "border-primary",
                            hasCurrentUserShift && "border-primary bg-primary/5 shadow-sm",
                          )}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div
                              className={cn(
                                "font-medium text-sm",
                                hasCurrentUserShift && "text-primary",
                              )}
                            >
                              {c.date!.getDate()} {MONTHS[month].slice(0, 3)} ·{" "}
                              {WEEKDAYS[c.date!.getDay()]}
                            </div>
                            <Badge variant={hasCurrentUserShift ? "default" : "secondary"}>
                              {hasCurrentUserShift ? "Meu plantão" : dayShifts.length}
                            </Badge>
                          </div>
                          {diurnos.length > 0 && (
                            <div className="mb-2">
                              <div className="text-[10px] uppercase font-semibold text-warning mb-1">
                                ☀ Diurno ({diurnos.length})
                              </div>
                              <div className="space-y-1">
                                {diurnos.map((s) => (
                                  <ShiftChip
                                    key={s.id}
                                    shift={s}
                                    onClick={() => setSelectedShift(s)}
                                    expanded
                                    currentUserId={currentUserId}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                          {noturnos.length > 0 && (
                            <div>
                              <div className="text-[10px] uppercase font-semibold text-info mb-1">
                                ☾ Noturno ({noturnos.length})
                              </div>
                              <div className="space-y-1">
                                {noturnos.map((s) => (
                                  <ShiftChip
                                    key={s.id}
                                    shift={s}
                                    onClick={() => setSelectedShift(s)}
                                    expanded
                                    currentUserId={currentUserId}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  {[...byDate.values()].flat().length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Nenhum plantão neste mês.
                    </p>
                  )}
                </div>
              </>
            ) : // Lista
            filtered.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm">Nenhum plantão neste período.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-muted-foreground border-b">
                    <tr>
                      <th className="py-2 pr-4">Data</th>
                      <th className="py-2 pr-4">Horário</th>
                      <th className="py-2 pr-4">Profissional</th>
                      <th className="py-2 pr-4">Unidade / Setor</th>
                      <th className="py-2 pr-4">Tipo</th>
                      <th className="py-2 pr-4">Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => (
                      <tr
                        key={s.id}
                        className={cn(
                          "border-b last:border-b-0 hover:bg-muted/30 cursor-pointer",
                          isUserShift(s, currentUserId) && "bg-primary/5 hover:bg-primary/10",
                        )}
                        onClick={() => setSelectedShift(s)}
                      >
                        <td className="py-2 pr-4 whitespace-nowrap">{s.shift_date}</td>
                        <td className="py-2 pr-4 whitespace-nowrap">
                          {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                        </td>
                        <td className="py-2 pr-4">
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={s.collaborator?.avatar_url ?? undefined} />
                              <AvatarFallback className="text-[10px]">
                                {initials(s.collaborator?.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="flex items-center gap-2">
                                <span>{s.collaborator?.full_name ?? "—"}</span>
                                {isUserShift(s, currentUserId) && (
                                  <Badge variant="default" className="h-5 px-1.5 text-[10px]">
                                    Meu plantão
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {s.collaborator?.category}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 pr-4">
                          {s.unit?.name}
                          <div className="text-xs text-muted-foreground">{s.sector}</div>
                        </td>
                        <td className="py-2 pr-4">{s.shift_type}</td>
                        <td className="py-2 pr-4">
                          <Badge variant={s.status === "ativo" ? "default" : "secondary"}>
                            {s.status}
                          </Badge>
                        </td>
                        <td className="py-2 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                          {canWrite && s.status === "ativo" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setCancelTarget(s);
                                setCancelReason("");
                              }}
                            >
                              <X className="h-4 w-4" />
                            </Button>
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

        {/* Modal: dia expandido */}
        <Dialog open={!!expandedDay} onOpenChange={(o) => !o && setExpandedDay(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Plantões em {expandedDay}</DialogTitle>
            </DialogHeader>
            <div className="space-y-1.5 max-h-[60vh] overflow-y-auto">
              {(byDate.get(expandedDay ?? "") ?? []).map((s) => (
                <ShiftChip
                  key={s.id}
                  shift={s}
                  expanded
                  currentUserId={currentUserId}
                  onClick={() => {
                    setSelectedShift(s);
                    setExpandedDay(null);
                  }}
                />
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Modal: detalhes do plantão */}
        <Dialog open={!!selectedShift} onOpenChange={(o) => !o && setSelectedShift(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Detalhes do plantão</DialogTitle>
            </DialogHeader>
            {selectedShift && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Avatar className="h-14 w-14">
                    <AvatarImage src={selectedShift.collaborator?.avatar_url ?? undefined} />
                    <AvatarFallback>
                      {initials(selectedShift.collaborator?.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-semibold">
                      {selectedShift.collaborator?.full_name ?? "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {selectedShift.collaborator?.category ?? "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      CPF: {maskCpf(selectedShift.collaborator?.cpf)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <Field label="Unidade" value={selectedShift.unit?.name} />
                  <Field label="Setor" value={selectedShift.sector} />
                  <Field label="Data" value={selectedShift.shift_date} />
                  <Field label="Tipo" value={selectedShift.shift_type} />
                  <Field label="Início" value={selectedShift.start_time.slice(0, 5)} />
                  <Field label="Término" value={selectedShift.end_time.slice(0, 5)} />
                  <Field
                    label="Duração"
                    value={`${durationHours(selectedShift.start_time, selectedShift.end_time)}h`}
                  />
                  <Field label="Status" value={selectedShift.status} />
                </div>
                {selectedShift.notes && <Field label="Observações" value={selectedShift.notes} />}
                {selectedShift.cancel_reason && (
                  <Field label="Cancelamento" value={selectedShift.cancel_reason} />
                )}
                {selectedShift.status === "ativo" && !isPastShift(selectedShift) && (
                  <div className="flex flex-col gap-2">
                    {(canWrite || isUserShift(selectedShift, currentUserId)) && (
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => openSwap(selectedShift)}
                      >
                        <ArrowLeftRight className="h-4 w-4 mr-2" />
                        Trocar plantão
                      </Button>
                    )}
                    {isUserShift(selectedShift, currentUserId) && (
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          setHandoffTarget(selectedShift);
                          setHandoffReason("");
                        }}
                      >
                        <ArrowLeftRight className="h-4 w-4 mr-2" />
                        Repassar plantão
                      </Button>
                    )}
                    {canWrite && (
                      <Button
                        variant="destructive"
                        className="w-full"
                        onClick={() => {
                          setCancelTarget(selectedShift);
                          setCancelReason("");
                        }}
                      >
                        <X className="h-4 w-4 mr-2" />
                        Cancelar plantão
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Troca de plantão — profissionais disponíveis */}
        <Dialog open={!!swapTarget} onOpenChange={(o) => !o && setSwapTarget(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Trocar plantão</DialogTitle>
            </DialogHeader>
            {swapTarget && (
              <div className="space-y-3">
                <div className="text-sm text-muted-foreground">
                  {swapTarget.shift_date} · {swapTarget.start_time.slice(0, 5)}–
                  {swapTarget.end_time.slice(0, 5)} · {swapTarget.sector}
                  {swapTarget.collaborator?.category
                    ? ` · ${swapTarget.collaborator.category}`
                    : ""}
                </div>
                <div className="text-xs text-muted-foreground">
                  {canWrite
                    ? "Troca direta entre setores da mesma unidade"
                    : "Profissionais da mesma unidade"}
                  {swapTarget.collaborator?.category ? " e categoria" : ""}.
                </div>
                <div className="max-h-[50vh] overflow-y-auto border rounded-md divide-y">
                  {swapLoading && (
                    <div className="p-6 text-center text-sm text-muted-foreground">Carregando…</div>
                  )}
                  {!swapLoading && swapList.length === 0 && (
                    <div className="p-6 text-center text-sm text-muted-foreground">
                      Nenhum profissional encontrado.
                    </div>
                  )}
                  {!swapLoading &&
                    swapList.map((c) => (
                      <div key={c.id} className="flex items-center gap-3 p-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={c.avatar_url ?? undefined} />
                          <AvatarFallback>{initials(c.full_name)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{c.full_name}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {c.category ?? "—"}
                            {c.unit_name ? ` · ${c.unit_name}` : ""}
                            {c.conflict
                              ? ` · ocupado ${c.conflict.start_time.slice(0, 5)}–${c.conflict.end_time.slice(0, 5)}`
                              : ""}
                          </div>
                        </div>
                        {c.available ? (
                          <Badge className="bg-success/15 text-success border-success/30 gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Disponível
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground gap-1">
                            <XCircle className="h-3 w-3" /> Ocupado
                          </Badge>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!c.available || swapBusy}
                          onClick={() => requestSwap(c)}
                        >
                          <ArrowLeftRight className="h-4 w-4 mr-1" />
                          {swapBusy ? "Processando…" : canWrite ? "Trocar agora" : "Solicitar"}
                        </Button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Cancelar plantão (motivo) */}
        {/* Repasse de plantão */}
        <Dialog open={!!handoffTarget} onOpenChange={(o) => !o && setHandoffTarget(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Repassar plantão</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {handoffTarget?.shift_date} · {handoffTarget?.start_time.slice(0, 5)}–
                {handoffTarget?.end_time.slice(0, 5)} · {handoffTarget?.sector}
              </p>
              <p className="text-xs text-muted-foreground">
                O plantão ficará disponível para profissionais da mesma unidade e categoria, mesmo
                que sejam de outro setor. A transferência só será efetivada após aprovação do
                gestor.
              </p>
              <div>
                <Label>Observação (opcional)</Label>
                <Textarea
                  value={handoffReason}
                  onChange={(e) => setHandoffReason(e.target.value)}
                  rows={3}
                  placeholder="Ex.: Preciso repassar este plantão"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setHandoffTarget(null)}>
                Voltar
              </Button>
              <Button onClick={requestHandoff} disabled={handoffBusy}>
                {handoffBusy ? "Publicando…" : "Publicar repasse"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!cancelTarget} onOpenChange={(o) => !o && setCancelTarget(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Cancelar plantão</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {cancelTarget?.collaborator?.full_name} · {cancelTarget?.shift_date} ·{" "}
                {cancelTarget?.start_time.slice(0, 5)}–{cancelTarget?.end_time.slice(0, 5)}
              </p>
              <div>
                <Label>Justificativa</Label>
                <Textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={3}
                  placeholder="Motivo do cancelamento"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCancelTarget(null)}>
                Voltar
              </Button>
              <Button variant="destructive" onClick={confirmCancel} disabled={cancelling}>
                {cancelling ? "Cancelando…" : "Confirmar cancelamento"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Exclusão em massa por colaborador */}
        <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Excluir plantões em massa</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Atua sobre os plantões do mês atual ({MONTHS[month]} {year})
                {fUnit !== "all" ? " na unidade filtrada" : ""}. Selecione um ou mais colaboradores.
              </p>
              <div>
                <Label>Modo</Label>
                <Select value={bulkMode} onValueChange={(v) => setBulkMode(v as any)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="delete">Excluir permanentemente</SelectItem>
                    <SelectItem value="cancel">Cancelar (manter histórico)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Colaboradores ({bulkCollabs.length} selecionados)</Label>
                <div className="border rounded-md max-h-56 overflow-y-auto p-2 space-y-1">
                  {Array.from(
                    new Map(
                      shifts
                        .filter((s) => s.collaborator)
                        .map((s) => [s.collaborator_id, s.collaborator!.full_name]),
                    ).entries(),
                  )
                    .sort((a, b) => a[1].localeCompare(b[1]))
                    .map(([id, name]) => (
                      <label
                        key={id}
                        className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/40 rounded px-1 py-0.5"
                      >
                        <input
                          type="checkbox"
                          checked={bulkCollabs.includes(id)}
                          onChange={(e) =>
                            setBulkCollabs((prev) =>
                              e.target.checked ? [...prev, id] : prev.filter((x) => x !== id),
                            )
                          }
                        />
                        <Avatar className="h-6 w-6">
                          <AvatarFallback className="text-[10px]">{initials(name)}</AvatarFallback>
                        </Avatar>
                        {name}
                      </label>
                    ))}
                  {shifts.length === 0 && (
                    <p className="text-xs text-muted-foreground p-2">Nenhum plantão no mês.</p>
                  )}
                </div>
              </div>
              {bulkMode === "cancel" && (
                <div>
                  <Label>Justificativa</Label>
                  <Textarea
                    value={bulkReason}
                    onChange={(e) => setBulkReason(e.target.value)}
                    rows={2}
                  />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setBulkOpen(false)}>
                Voltar
              </Button>
              <Button variant="destructive" onClick={runBulk} disabled={bulkBusy}>
                {bulkBusy
                  ? "Processando…"
                  : bulkMode === "delete"
                    ? "Excluir"
                    : "Cancelar plantões"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-[11px] uppercase text-muted-foreground">{label}</div>
      <div className="text-sm">{value ?? "—"}</div>
    </div>
  );
}

function ShiftChip({
  shift,
  onClick,
  expanded,
  currentUserId,
}: {
  shift: Shift;
  onClick: () => void;
  expanded?: boolean;
  currentUserId?: string | null;
}) {
  const h = durationHours(shift.start_time, shift.end_time);
  const first = shift.collaborator?.full_name?.split(/\s+/)[0] ?? "—";
  const highlighted = isUserShift(shift, currentUserId);
  const content = (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-1.5 rounded px-1 py-0.5 hover:bg-muted/60 text-left border",
        highlighted && "border-primary bg-primary/10 text-primary hover:bg-primary/15",
        shift.status === "cancelado"
          ? "opacity-60 line-through border-dashed"
          : !highlighted && "border-transparent",
      )}
    >
      <Avatar className="h-5 w-5 shrink-0">
        <AvatarImage src={shift.collaborator?.avatar_url ?? undefined} />
        <AvatarFallback className="text-[9px]">
          {initials(shift.collaborator?.full_name)}
        </AvatarFallback>
      </Avatar>
      <span className="truncate text-[11px] flex-1">
        {expanded ? shift.collaborator?.full_name : first}
      </span>
      {highlighted && expanded && (
        <Badge variant="default" className="h-4 px-1 text-[9px]">
          Meu
        </Badge>
      )}
      <span className={cn("text-[9px] px-1 rounded border shrink-0", durationBadgeClass(h))}>
        {h}h
      </span>
      {expanded && (
        <span className="text-[10px] text-muted-foreground">{shift.start_time.slice(0, 5)}</span>
      )}
    </button>
  );
  if (expanded) return content;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        <div className="font-medium">{shift.collaborator?.full_name}</div>
        {highlighted && <div className="text-primary font-medium">Meu plantão</div>}
        <div>
          {shift.start_time.slice(0, 5)} – {shift.end_time.slice(0, 5)} · {h}h
        </div>
        <div className="text-muted-foreground">
          {shift.sector} · {shift.unit?.name}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

function ShiftGroup({
  label,
  icon,
  tone,
  shifts,
  max,
  currentUserId,
  onPick,
  onMore,
}: {
  label: string;
  icon: string;
  tone: "warning" | "info";
  shifts: Shift[];
  max: number;
  currentUserId?: string | null;
  onPick: (s: Shift) => void;
  onMore: () => void;
}) {
  if (shifts.length === 0) return null;
  const toneClass =
    tone === "warning"
      ? "text-warning border-warning/30 bg-warning/5"
      : "text-info border-info/30 bg-info/5";
  return (
    <div className={cn("rounded border px-1 py-0.5", toneClass)}>
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-semibold uppercase">
          {icon} {label}
        </span>
        <span className="text-[9px] opacity-70">{shifts.length}</span>
      </div>
      <div className="flex flex-col gap-0.5 mt-0.5">
        {shifts.slice(0, max).map((s) => (
          <ShiftChip key={s.id} shift={s} currentUserId={currentUserId} onClick={() => onPick(s)} />
        ))}
        {shifts.length > max && (
          <button onClick={onMore} className="text-[9px] text-primary hover:underline text-left">
            +{shifts.length - max} ver mais
          </button>
        )}
      </div>
    </div>
  );
}
