import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function getRoles(userId: string): Promise<string[]> {
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  return ((data ?? []) as Array<{ role: string }>).map((r) => r.role);
}

async function getAllowedUnits(userId: string) {
  const { data } = await supabaseAdmin.from("user_units").select("unit_id").eq("user_id", userId);
  return ((data ?? []) as Array<{ unit_id: string }>).map((r) => r.unit_id);
}

async function getCollaborator(userId: string) {
  const { data } = await supabaseAdmin
    .from("collaborators")
    .select("id, full_name, category, unit_id, user_id, status")
    .eq("user_id", userId)
    .eq("status", "ativo")
    .maybeSingle();
  return data as any;
}

async function canManageUnit(userId: string, unitId: string, roles?: string[]) {
  const userRoles = roles ?? (await getRoles(userId));
  if (userRoles.includes("admin")) return true;
  if (!userRoles.includes("gestor")) return false;
  const allowed = await getAllowedUnits(userId);
  return allowed.includes(unitId);
}

async function audit(
  actorId: string,
  action: string,
  entity: string,
  entityId: string | null,
  unitId: string | null,
  details: any,
) {
  const { data: actor } = await supabaseAdmin
    .from("profiles")
    .select("full_name")
    .eq("id", actorId)
    .maybeSingle();
  await supabaseAdmin.from("audit_logs").insert({
    actor_id: actorId,
    actor_name: actor?.full_name ?? null,
    action,
    entity,
    entity_id: entityId,
    unit_id: unitId,
    details,
  });
}

function hoursBetween(date: string, start: string, end: string) {
  const startDate = new Date(`${date}T${start}`);
  let endDate = new Date(`${date}T${end}`);
  if (endDate <= startDate) endDate = new Date(endDate.getTime() + 24 * 60 * 60 * 1000);
  return Math.max(0, (endDate.getTime() - startDate.getTime()) / 36e5);
}

const monthSchema = z.object({
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(0).max(11),
  unitId: z.string().uuid().optional().nullable(),
});

export const getPresenceBoard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        unitId: z.string().uuid().optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const roles = await getRoles(userId);
    const isAdmin = roles.includes("admin");
    const isGestor = roles.includes("gestor");
    const me = await getCollaborator(userId);
    const allowedUnits = isAdmin ? [] : await getAllowedUnits(userId);

    let query = supabaseAdmin
      .from("shifts")
      .select(
        "id, shift_date, start_time, end_time, sector, shift_type, status, unit_id, collaborator_id, collaborator:collaborators(id, full_name, category, user_id), unit:units(id, name), attendance:shift_attendance(id, status, check_in_at, check_out_at, check_in_note, check_out_note)",
      )
      .eq("shift_date", data.date)
      .neq("status", "cancelado")
      .order("start_time", { ascending: true });

    if (data.unitId) query = query.eq("unit_id", data.unitId);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    let shifts = ((rows as any[]) ?? []).map((shift) => ({
      ...shift,
      attendance: Array.isArray(shift.attendance) ? shift.attendance[0] : shift.attendance,
    }));

    if (!isAdmin) {
      if (isGestor) {
        shifts = shifts.filter((s) => allowedUnits.includes(s.unit_id));
      } else {
        shifts = shifts.filter((s) => me && s.collaborator_id === me.id);
      }
    }

    return {
      shifts,
      canManage: isAdmin || isGestor,
      units: Array.from(
        new Map(
          shifts.map((s) => [s.unit_id, { id: s.unit_id, name: s.unit?.name ?? "Unidade" }]),
        ).values(),
      ),
    };
  });

const attendanceSchema = z.object({
  shiftId: z.string().uuid(),
  action: z.enum(["check_in", "check_out"]),
  lat: z.number().optional().nullable(),
  lng: z.number().optional().nullable(),
  note: z.string().max(500).optional().nullable(),
});

export const markShiftAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => attendanceSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const roles = await getRoles(userId);
    const { data: shift } = await supabaseAdmin
      .from("shifts")
      .select("id, collaborator_id, unit_id, shift_date, start_time, end_time, status")
      .eq("id", data.shiftId)
      .maybeSingle();
    if (!shift) throw new Error("Plantão não encontrado");
    if (shift.status === "cancelado") throw new Error("Plantão cancelado não aceita presença");

    const me = await getCollaborator(userId);
    const canManage = await canManageUnit(userId, shift.unit_id, roles);
    if (!canManage && (!me || me.id !== shift.collaborator_id)) {
      throw new Error("Sem permissão para registrar presença neste plantão");
    }

    const base = {
      shift_id: shift.id,
      collaborator_id: shift.collaborator_id,
      unit_id: shift.unit_id,
      created_by: userId,
    };

    if (data.action === "check_in") {
      const { data: row, error } = await (supabaseAdmin.from("shift_attendance" as any) as any)
        .upsert(
          {
            ...base,
            status: "em_andamento",
            check_in_at: new Date().toISOString(),
            check_in_lat: data.lat ?? null,
            check_in_lng: data.lng ?? null,
            check_in_note: data.note || null,
          },
          { onConflict: "shift_id" },
        )
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      await audit(userId, "check_in_shift", "shift_attendance", row.id, shift.unit_id, {
        shiftId: shift.id,
      });
      return { ok: true };
    }

    const { data: existing } = await (supabaseAdmin.from("shift_attendance" as any) as any)
      .select("id, check_in_at")
      .eq("shift_id", shift.id)
      .maybeSingle();
    if (!existing?.check_in_at) throw new Error("Faça check-in antes do check-out");

    const { data: row, error } = await (supabaseAdmin.from("shift_attendance" as any) as any)
      .update({
        status: "concluido",
        check_out_at: new Date().toISOString(),
        check_out_lat: data.lat ?? null,
        check_out_lng: data.lng ?? null,
        check_out_note: data.note || null,
      })
      .eq("shift_id", shift.id)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await audit(userId, "check_out_shift", "shift_attendance", row.id, shift.unit_id, {
      shiftId: shift.id,
    });
    return { ok: true };
  });

export const getOperationsReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => monthSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const roles = await getRoles(userId);
    const isAdmin = roles.includes("admin");
    const isGestor = roles.includes("gestor");
    if (!isAdmin && !isGestor) throw new Error("Sem permissão para relatórios gerenciais");

    const allowedUnits = isAdmin ? [] : await getAllowedUnits(userId);
    if (!isAdmin && data.unitId && !allowedUnits.includes(data.unitId)) {
      throw new Error("Sem permissão para esta unidade");
    }

    const monthStart = `${data.year}-${String(data.month + 1).padStart(2, "0")}-01`;
    const nextMonth =
      data.month === 11
        ? `${data.year + 1}-01-01`
        : `${data.year}-${String(data.month + 2).padStart(2, "0")}-01`;

    let query = supabaseAdmin
      .from("shifts")
      .select(
        "id, shift_date, start_time, end_time, shift_type, sector, status, unit_id, collaborator_id, collaborator:collaborators(full_name, category), unit:units(name), attendance:shift_attendance(status, check_in_at, check_out_at)",
      )
      .gte("shift_date", monthStart)
      .lt("shift_date", nextMonth)
      .order("shift_date", { ascending: true });

    if (data.unitId) query = query.eq("unit_id", data.unitId);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    let shifts = ((rows as any[]) ?? []).map((s) => ({
      ...s,
      attendance: Array.isArray(s.attendance) ? s.attendance[0] : s.attendance,
      hours: hoursBetween(s.shift_date, s.start_time, s.end_time),
    }));
    if (!isAdmin) shifts = shifts.filter((s) => allowedUnits.includes(s.unit_id));

    const totals = {
      shifts: shifts.length,
      activeShifts: shifts.filter((s) => s.status === "ativo").length,
      canceledShifts: shifts.filter((s) => s.status === "cancelado").length,
      hours: shifts.reduce((sum, s) => sum + s.hours, 0),
      checkedIn: shifts.filter((s) => s.attendance?.check_in_at).length,
      completed: shifts.filter((s) => s.attendance?.check_out_at).length,
    };

    const byProfessional = Object.values(
      shifts.reduce((acc: Record<string, any>, s) => {
        const key = s.collaborator_id;
        acc[key] ??= {
          collaborator_id: key,
          professional: s.collaborator?.full_name ?? "Profissional",
          category: s.collaborator?.category ?? null,
          unit: s.unit?.name ?? "Unidade",
          shifts: 0,
          hours: 0,
          completed: 0,
        };
        acc[key].shifts += 1;
        acc[key].hours += s.hours;
        if (s.attendance?.check_out_at) acc[key].completed += 1;
        return acc;
      }, {}),
    );

    const bySector = Object.values(
      shifts.reduce((acc: Record<string, any>, s) => {
        const key = `${s.unit_id}|${s.sector}`;
        acc[key] ??= {
          sector: s.sector,
          unit: s.unit?.name ?? "Unidade",
          shifts: 0,
          hours: 0,
        };
        acc[key].shifts += 1;
        acc[key].hours += s.hours;
        return acc;
      }, {}),
    );

    const { data: units } = await supabaseAdmin
      .from("units")
      .select("id, name")
      .eq("active", true)
      .order("name");

    return {
      totals,
      byProfessional,
      bySector,
      shifts,
      units: isAdmin ? (units ?? []) : (units ?? []).filter((u) => allowedUnits.includes(u.id)),
    };
  });

export const listAnnouncements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const roles = await getRoles(userId);
    const allowedUnits = roles.includes("admin") ? [] : await getAllowedUnits(userId);
    const me = await getCollaborator(userId);

    const { data: reads } = await (supabaseAdmin.from("announcement_reads" as any) as any)
      .select("announcement_id, read_at")
      .eq("user_id", userId);
    const readMap = new Map(((reads as any[]) ?? []).map((r) => [r.announcement_id, r.read_at]));

    const { data, error } = await (supabaseAdmin.from("official_announcements" as any) as any)
      .select(
        "id, title, body, priority, unit_id, audience, active, created_at, created_by, unit:units(name)",
      )
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);

    const items = ((data as any[]) ?? [])
      .filter((a) => {
        if (!a.unit_id) return true;
        return (
          roles.includes("admin") || allowedUnits.includes(a.unit_id) || me?.unit_id === a.unit_id
        );
      })
      .map((a) => ({ ...a, read_at: readMap.get(a.id) ?? null }));

    return {
      items,
      canCreate: roles.includes("admin") || roles.includes("gestor"),
      units: await (async () => {
        const { data: units } = await supabaseAdmin
          .from("units")
          .select("id, name")
          .eq("active", true)
          .order("name");
        return roles.includes("admin")
          ? (units ?? [])
          : (units ?? []).filter((u) => allowedUnits.includes(u.id));
      })(),
    };
  });

export const createAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        title: z.string().trim().min(3).max(120),
        body: z.string().trim().min(5).max(2000),
        priority: z.enum(["normal", "importante", "urgente"]),
        unitId: z.string().uuid().optional().nullable(),
        audience: z.enum(["todos", "gestores", "profissionais"]).default("todos"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const roles = await getRoles(userId);
    if (!roles.includes("admin") && !roles.includes("gestor")) {
      throw new Error("Sem permissão para criar avisos");
    }
    if (roles.includes("gestor")) {
      if (!data.unitId) throw new Error("Gestores devem publicar avisos para uma unidade");
      if (!(await canManageUnit(userId, data.unitId, roles))) {
        throw new Error("Sem permissão para esta unidade");
      }
    }

    const { data: row, error } = await (supabaseAdmin.from("official_announcements" as any) as any)
      .insert({
        title: data.title,
        body: data.body,
        priority: data.priority,
        unit_id: data.unitId ?? null,
        audience: data.audience,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await audit(
      userId,
      "create_announcement",
      "official_announcement",
      row.id,
      data.unitId ?? null,
      {
        title: data.title,
        priority: data.priority,
      },
    );
    return { ok: true, id: row.id };
  });

export const acknowledgeAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ announcementId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { error } = await (supabaseAdmin.from("announcement_reads" as any) as any).upsert({
      announcement_id: data.announcementId,
      user_id: userId,
      read_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
