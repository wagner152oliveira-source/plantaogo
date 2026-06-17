import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Activity, CheckCircle2, Clock, LogIn, LogOut, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { getPresenceBoard, markShiftAttendance } from "@/lib/operations.functions";

export const Route = createFileRoute("/presenca")({
  component: PresencePage,
  head: () => ({ meta: [{ title: "Controle de Presença - PlantãoGo" }] }),
});

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function time(v?: string | null) {
  return v ? new Date(v).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—";
}

function getPosition(): Promise<{ lat: number | null; lng: number | null }> {
  if (!navigator.geolocation) return Promise.resolve({ lat: null, lng: null });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve({ lat: null, lng: null }),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  });
}

function PresencePage() {
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const boardFn = useServerFn(getPresenceBoard);
  const markFn = useServerFn(markShiftAttendance);
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["presence", date],
    queryFn: () => boardFn({ data: { date } }),
  });

  async function mark(shiftId: string, action: "check_in" | "check_out") {
    setBusy(`${shiftId}:${action}`);
    const coords = await getPosition();
    try {
      await markFn({ data: { shiftId, action, ...coords, note: note || null } });
      toast.success(action === "check_in" ? "Check-in registrado" : "Check-out registrado");
      setNote("");
      await qc.invalidateQueries({ queryKey: ["presence", date] });
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao registrar presença");
    } finally {
      setBusy(null);
    }
  }

  const shifts = (query.data as any)?.shifts ?? [];
  const checkedIn = shifts.filter((s: any) => s.attendance?.check_in_at).length;
  const completed = shifts.filter((s: any) => s.attendance?.check_out_at).length;

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[1.75rem] bg-primary p-6 text-primary-foreground sm:p-8">
        <Badge className="mb-4 rounded-full border-white/15 bg-white/12 text-primary-foreground">
          Check-in e check-out
        </Badge>
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Controle de presença</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/78">
              Registre entrada e saída dos plantões, com horário e localização quando disponível.
            </p>
          </div>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 rounded-full border border-white/20 bg-white/12 px-4 text-sm font-semibold text-white outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Plantões do dia", value: shifts.length, icon: Activity },
          { label: "Com check-in", value: checkedIn, icon: LogIn },
          { label: "Concluídos", value: completed, icon: CheckCircle2 },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-3xl font-bold">{item.value}</p>
              </div>
              <div className="rounded-2xl bg-primary/10 p-3 text-primary">
                <item.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4 text-primary" />
            Plantões e registros
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Observação opcional para o próximo registro"
          />
          {query.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Carregando...</p>
          ) : shifts.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum plantão encontrado para esta data.
            </p>
          ) : (
            <div className="grid gap-3">
              {shifts.map((shift: any) => {
                const att = shift.attendance;
                const done = Boolean(att?.check_out_at);
                const started = Boolean(att?.check_in_at);
                return (
                  <div
                    key={shift.id}
                    className="flex flex-col gap-4 rounded-2xl border bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{shift.collaborator?.full_name}</p>
                        <Badge variant={done ? "success" : started ? "warning" : "secondary"}>
                          {done ? "Concluído" : started ? "Em andamento" : "Aguardando"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {shift.start_time.slice(0, 5)} às {shift.end_time.slice(0, 5)} ·{" "}
                        {shift.sector} · {shift.unit?.name}
                      </p>
                      <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span>Entrada: {time(att?.check_in_at)}</span>
                        <span>Saída: {time(att?.check_out_at)}</span>
                        {att?.check_in_at && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            Localização registrada quando autorizada
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        disabled={started || busy === `${shift.id}:check_in`}
                        onClick={() => mark(shift.id, "check_in")}
                      >
                        <LogIn className="h-4 w-4" />
                        Check-in
                      </Button>
                      <Button
                        disabled={!started || done || busy === `${shift.id}:check_out`}
                        onClick={() => mark(shift.id, "check_out")}
                      >
                        <LogOut className="h-4 w-4" />
                        Check-out
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
