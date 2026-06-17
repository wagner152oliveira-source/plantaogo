import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const CATEGORIES = [
  "medico",
  "enfermeiro",
  "tecnico_enfermagem",
  "fisioterapeuta",
  "outro",
] as const;

const rowSchema = z.object({
  cpf: z.string(),
  full_name: z.string().trim().min(2).max(200),
  category: z.string().trim().min(1),
  sector: z.string().trim().min(1).max(100),
  shift_date: z.string(),
  start_time: z.string(),
  end_time: z.string(),
  shift_type: z.string().trim().min(1).max(50),
  notes: z.string().max(500).optional().nullable(),
  council: z.string().max(50).optional().nullable(),
  council_number: z.string().max(50).optional().nullable(),
  specialty: z.string().max(100).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().max(255).optional().nullable(),
});

type RowInput = z.infer<typeof rowSchema>;

const normalizeCpf = (v: string) => (v || "").replace(/\D/g, "");
const toTime = (v: string) => {
  const s = String(v || "").trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = parseInt(m[1], 10),
    mm = parseInt(m[2], 10);
  if (h > 23 || mm > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};
const toDate = (v: string) => {
  const s = String(v || "").trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
};

async function getRoles(client: any, userId: string): Promise<string[]> {
  const { data } = await client.from("user_roles").select("role").eq("user_id", userId);
  return (data ?? []).map((r: any) => r.role);
}

async function canWriteUnit(client: any, userId: string, unitId: string) {
  const roles = await getRoles(client, userId);
  if (roles.includes("admin")) return { ok: true, isAdmin: true, isGestor: false };
  if (!roles.includes("gestor")) return { ok: false, isAdmin: false, isGestor: false };
  const { data } = await client
    .from("user_units")
    .select("unit_id")
    .eq("user_id", userId)
    .eq("unit_id", unitId);
  return { ok: (data?.length ?? 0) > 0, isAdmin: false, isGestor: true };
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

const validateSchema = z.object({
  unitId: z.string().uuid(),
  fileName: z.string().max(255).optional(),
  rows: z.array(z.any()).min(1).max(5000),
});

type ValidationRow = {
  index: number;
  raw: any;
  normalized?: any;
  status: "valida" | "erro" | "duplicada" | "conflito";
  errors: string[];
  collaboratorExists?: boolean;
};

export const validateShifts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => validateSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const perm = await canWriteUnit(supabase, userId, data.unitId);
    if (!perm.ok) throw new Error("Sem permissão para esta unidade");

    const { data: unit } = await supabaseAdmin
      .from("units")
      .select("id, name, active")
      .eq("id", data.unitId)
      .maybeSingle();
    if (!unit || !unit.active) throw new Error("Unidade inválida ou inativa");

    const { data: sectorRows } = await supabaseAdmin
      .from("unit_sectors")
      .select("name, active")
      .eq("unit_id", data.unitId);
    const activeSectorSet = new Set(
      (sectorRows ?? []).filter((s: any) => s.active).map((s: any) => s.name.toLowerCase()),
    );
    const knownSectorSet = new Set((sectorRows ?? []).map((s: any) => s.name.toLowerCase()));

    const results: ValidationRow[] = [];
    const seen = new Map<string, number>();

    const cpfs = Array.from(
      new Set(data.rows.map((r: any) => normalizeCpf(r?.cpf)).filter(Boolean)),
    );
    const { data: existingCollabs } = cpfs.length
      ? await supabaseAdmin
          .from("collaborators")
          .select(
            "id, cpf, full_name, category, council, council_number, specialty, phone, email, status, user_id",
          )
          .in("cpf", cpfs)
      : { data: [] as any[] };
    const collabByCpf = new Map((existingCollabs ?? []).map((c: any) => [c.cpf, c]));

    for (let i = 0; i < data.rows.length; i++) {
      const raw = data.rows[i] ?? {};
      const errors: string[] = [];
      const cpf = normalizeCpf(raw.cpf);
      if (cpf.length !== 11) errors.push("CPF inválido");
      const parsed = rowSchema.safeParse(raw);
      if (!parsed.success) {
        for (const issue of parsed.error.issues)
          errors.push(`${issue.path.join(".")}: ${issue.message}`);
      }
      const category = String(raw.category || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "_");
      if (category && !CATEGORIES.includes(category as any)) errors.push("Categoria inválida");
      const date = toDate(String(raw.shift_date || ""));
      if (!date) errors.push("Data inválida");
      const start = toTime(String(raw.start_time || ""));
      const end = toTime(String(raw.end_time || ""));
      if (!start) errors.push("Hora início inválida");
      if (!end) errors.push("Hora término inválida");
      if (start && end && end <= start) errors.push("Hora término deve ser maior que início");

      const sector = String(raw.sector || "").trim();
      if (!sector) errors.push("Setor obrigatório");
      else if (!knownSectorSet.has(sector.toLowerCase()))
        errors.push(`Setor "${sector}" não existe na unidade`);
      else if (!activeSectorSet.has(sector.toLowerCase()))
        errors.push(`Setor "${sector}" está inativo`);
      const shiftType = String(raw.shift_type || "").trim();
      if (!shiftType) errors.push("Tipo de plantão obrigatório");
      const fullName = String(raw.full_name || "").trim();
      if (fullName.length < 2) errors.push("Nome obrigatório");

      let status: ValidationRow["status"] = errors.length ? "erro" : "valida";
      let dupKey = "";
      if (cpf && date && start && end) {
        dupKey = `${cpf}|${data.unitId}|${date}|${start}|${end}`;
        if (seen.has(dupKey)) {
          status = "duplicada";
          errors.push(`Duplicada da linha ${(seen.get(dupKey) ?? 0) + 1} no arquivo`);
        } else seen.set(dupKey, i);
      }

      const exists = cpf ? collabByCpf.get(cpf) : null;
      if (status === "valida" && cpf && date && start && end) {
        const { data: dup } = await supabaseAdmin
          .from("shifts")
          .select("id")
          .eq("unit_id", data.unitId)
          .eq("shift_date", date)
          .eq("start_time", start)
          .eq("end_time", end)
          .in("collaborator_id", exists ? [exists.id] : ["00000000-0000-0000-0000-000000000000"]);
        if ((dup?.length ?? 0) > 0) {
          status = "duplicada";
          errors.push("Plantão idêntico já cadastrado");
        }

        if (status === "valida" && exists) {
          const { data: conflicts } = await supabaseAdmin
            .from("shifts")
            .select("id, unit_id, shift_date, start_time, end_time, status")
            .eq("collaborator_id", exists.id)
            .eq("shift_date", date)
            .eq("status", "ativo");
          const hasOverlap = (conflicts ?? []).some(
            (s: any) => s.start_time < end && s.end_time > start,
          );
          if (hasOverlap) {
            status = "conflito";
            errors.push("Conflito de horário em outro plantão");
          }
        }
      }

      results.push({
        index: i,
        raw,
        normalized: {
          cpf,
          full_name: fullName,
          category,
          sector,
          shift_date: date,
          start_time: start,
          end_time: end,
          shift_type: shiftType,
          notes: raw.notes ?? null,
          council: raw.council ?? null,
          council_number: raw.council_number ?? null,
          specialty: raw.specialty ?? null,
          phone: raw.phone ?? null,
          email: raw.email ?? null,
        },
        status,
        errors,
        collaboratorExists: Boolean(exists),
      });
    }

    const summary = {
      total: results.length,
      validas: results.filter((r) => r.status === "valida").length,
      erros: results.filter((r) => r.status === "erro").length,
      duplicadas: results.filter((r) => r.status === "duplicada").length,
      conflitos: results.filter((r) => r.status === "conflito").length,
      cpfsNovos: Array.from(
        new Set(
          results
            .filter((r) => r.normalized?.cpf && !r.collaboratorExists)
            .map((r) => r.normalized.cpf),
        ),
      ).length,
      cpfsExistentes: Array.from(
        new Set(results.filter((r) => r.collaboratorExists).map((r) => r.normalized.cpf)),
      ).length,
    };
    return { unit, rows: results, summary };
  });

const commitSchema = z.object({
  unitId: z.string().uuid(),
  source: z.enum(["manual", "planilha"]),
  fileName: z.string().max(255).optional().nullable(),
  rows: z
    .array(
      z.object({
        cpf: z.string().length(11),
        full_name: z.string().min(2),
        category: z.enum(CATEGORIES),
        sector: z.string().min(1),
        shift_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        start_time: z.string().regex(/^\d{2}:\d{2}$/),
        end_time: z.string().regex(/^\d{2}:\d{2}$/),
        shift_type: z.string().min(1),
        notes: z.string().nullable().optional(),
        council: z.string().nullable().optional(),
        council_number: z.string().nullable().optional(),
        specialty: z.string().nullable().optional(),
        phone: z.string().nullable().optional(),
        email: z.string().nullable().optional(),
      }),
    )
    .min(1)
    .max(5000),
});

export const commitShifts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => commitSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const perm = await canWriteUnit(supabase, userId, data.unitId);
    if (!perm.ok) throw new Error("Sem permissão para esta unidade");

    // Validate sectors against unit's active sectors
    const { data: sectorRows } = await supabaseAdmin
      .from("unit_sectors")
      .select("name, active")
      .eq("unit_id", data.unitId);
    const activeSectors = new Set(
      (sectorRows ?? []).filter((s: any) => s.active).map((s: any) => s.name.toLowerCase()),
    );
    const invalidSectors = Array.from(
      new Set(
        data.rows.map((r) => r.sector.trim()).filter((s) => !activeSectors.has(s.toLowerCase())),
      ),
    );
    if (invalidSectors.length) {
      throw new Error(
        `Setor(es) inexistente(s) ou inativo(s) na unidade: ${invalidSectors.join(", ")}`,
      );
    }

    let importId: string | null = null;
    if (data.source === "planilha") {
      const { data: imp } = await supabaseAdmin
        .from("shift_imports")
        .insert({
          file_name: data.fileName || "planilha.xlsx",
          total_rows: data.rows.length,
          valid_rows: data.rows.length,
          error_rows: 0,
          unit_id: data.unitId,
          created_by: userId,
        })
        .select("id")
        .single();
      importId = imp?.id ?? null;
    }

    const cpfs = Array.from(new Set(data.rows.map((r) => r.cpf)));
    const { data: existingRows } = await supabaseAdmin
      .from("collaborators")
      .select("*")
      .in("cpf", cpfs);
    const byCpf = new Map((existingRows ?? []).map((c: any) => [c.cpf, c]));

    for (const r of data.rows) {
      if (byCpf.has(r.cpf)) continue;
      const { data: created, error } = await supabaseAdmin
        .from("collaborators")
        .insert({
          cpf: r.cpf,
          full_name: r.full_name,
          category: r.category,
          council: r.council || null,
          council_number: r.council_number || null,
          specialty: r.specialty || null,
          phone: r.phone || null,
          email: r.email || null,
          unit_id: data.unitId,
          status: "sem_login",
        })
        .select("*")
        .single();
      if (error) throw new Error(`Falha ao criar colaborador CPF ${r.cpf}: ${error.message}`);
      byCpf.set(r.cpf, created);
    }

    let created = 0,
      skipped = 0;
    const errors: { cpf: string; error: string }[] = [];
    for (const r of data.rows) {
      const collab = byCpf.get(r.cpf);
      const { error } = await supabaseAdmin.from("shifts").insert({
        collaborator_id: collab.id,
        unit_id: data.unitId,
        sector: r.sector,
        shift_date: r.shift_date,
        start_time: r.start_time,
        end_time: r.end_time,
        shift_type: r.shift_type,
        notes: r.notes || null,
        source: data.source,
        import_id: importId,
        created_by: userId,
      });
      if (error) {
        if (error.code === "23505") skipped++;
        else errors.push({ cpf: r.cpf, error: error.message });
      } else created++;
    }

    await audit(
      userId,
      data.source === "planilha" ? "import_shifts" : "create_shifts_manual",
      "shifts",
      importId,
      data.unitId,
      {
        source: data.source,
        fileName: data.fileName,
        total: data.rows.length,
        created,
        skipped,
        errors,
      },
    );

    return { created, skipped, errors, importId };
  });

export const findCollaboratorByCpf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ cpf: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin") && !roles.includes("gestor")) throw new Error("Sem permissão");
    const cpf = normalizeCpf(data.cpf);
    if (cpf.length !== 11) return null;
    const { data: row } = await supabaseAdmin
      .from("collaborators")
      .select(
        "id, cpf, full_name, category, council, council_number, specialty, phone, email, unit_id, status",
      )
      .eq("cpf", cpf)
      .maybeSingle();
    return row;
  });

export const cancelShift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        shiftId: z.string().uuid(),
        reason: z.string().trim().min(3).max(500),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: shift } = await supabaseAdmin
      .from("shifts")
      .select("*")
      .eq("id", data.shiftId)
      .maybeSingle();
    if (!shift) throw new Error("Plantão não encontrado");
    const perm = await canWriteUnit(supabase, userId, shift.unit_id);
    if (!perm.ok) throw new Error("Sem permissão para esta unidade");

    const { error } = await supabaseAdmin
      .from("shifts")
      .update({
        status: "cancelado",
        cancel_reason: data.reason,
      })
      .eq("id", data.shiftId);
    if (error) throw new Error(error.message);

    await audit(userId, "cancel_shift", "shift", data.shiftId, shift.unit_id, {
      reason: data.reason,
    });
    return { ok: true };
  });

export const updateShift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        shiftId: z.string().uuid(),
        sector: z.string().trim().min(1).max(100).optional(),
        shift_date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        start_time: z
          .string()
          .regex(/^\d{2}:\d{2}$/)
          .optional(),
        end_time: z
          .string()
          .regex(/^\d{2}:\d{2}$/)
          .optional(),
        shift_type: z.string().trim().min(1).max(50).optional(),
        notes: z.string().max(500).nullable().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: shift } = await supabaseAdmin
      .from("shifts")
      .select("*")
      .eq("id", data.shiftId)
      .maybeSingle();
    if (!shift) throw new Error("Plantão não encontrado");
    const perm = await canWriteUnit(supabase, userId, shift.unit_id);
    if (!perm.ok) throw new Error("Sem permissão para esta unidade");

    const next = {
      sector: data.sector ?? shift.sector,
      shift_date: data.shift_date ?? shift.shift_date,
      start_time: data.start_time ?? shift.start_time,
      end_time: data.end_time ?? shift.end_time,
      shift_type: data.shift_type ?? shift.shift_type,
      notes: data.notes !== undefined ? data.notes : shift.notes,
    };
    if (next.end_time <= next.start_time) throw new Error("Hora término deve ser maior que início");

    const { data: others } = await supabaseAdmin
      .from("shifts")
      .select("id, start_time, end_time")
      .eq("collaborator_id", shift.collaborator_id)
      .eq("shift_date", next.shift_date)
      .eq("status", "ativo")
      .neq("id", shift.id);
    const overlap = (others ?? []).some(
      (s: any) => s.start_time < next.end_time && s.end_time > next.start_time,
    );
    if (overlap) throw new Error("Conflito de horário com outro plantão");

    const { error } = await supabaseAdmin.from("shifts").update(next).eq("id", data.shiftId);
    if (error) throw new Error(error.message);
    await audit(userId, "update_shift", "shift", data.shiftId, shift.unit_id, {
      before: shift,
      after: next,
    });
    return { ok: true };
  });

export const bulkDeleteShifts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        collaboratorIds: z.array(z.string().uuid()).min(1).max(500),
        unitId: z.string().uuid().optional(),
        dateFrom: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        dateTo: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        mode: z.enum(["delete", "cancel"]).default("delete"),
        reason: z.string().trim().min(3).max(500).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    const isAdmin = roles.includes("admin");
    const isGestor = roles.includes("gestor");
    if (!isAdmin && !isGestor) throw new Error("Sem permissão");
    if (data.mode === "cancel" && !data.reason)
      throw new Error("Justificativa obrigatória ao cancelar");

    let q = supabaseAdmin
      .from("shifts")
      .select("id, unit_id, collaborator_id, shift_date")
      .in("collaborator_id", data.collaboratorIds);
    if (data.unitId) q = q.eq("unit_id", data.unitId);
    if (data.dateFrom) q = q.gte("shift_date", data.dateFrom);
    if (data.dateTo) q = q.lte("shift_date", data.dateTo);
    const { data: targets, error: selErr } = await q;
    if (selErr) throw new Error(selErr.message);

    // Gestor: filter to allowed units
    let allowed = targets ?? [];
    if (!isAdmin) {
      const { data: uu } = await supabaseAdmin
        .from("user_units")
        .select("unit_id")
        .eq("user_id", userId);
      const allowedSet = new Set((uu ?? []).map((r: any) => r.unit_id));
      allowed = allowed.filter((s: any) => allowedSet.has(s.unit_id));
    }
    if (allowed.length === 0) return { affected: 0 };
    const ids = allowed.map((s: any) => s.id);

    if (data.mode === "delete") {
      const { error } = await supabaseAdmin.from("shifts").delete().in("id", ids);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin
        .from("shifts")
        .update({ status: "cancelado", cancel_reason: data.reason })
        .in("id", ids);
      if (error) throw new Error(error.message);
    }

    const units = Array.from(new Set(allowed.map((s: any) => s.unit_id)));
    await audit(
      userId,
      data.mode === "delete" ? "bulk_delete_shifts" : "bulk_cancel_shifts",
      "shifts",
      null,
      units.length === 1 ? units[0] : null,
      {
        collaboratorIds: data.collaboratorIds,
        affected: ids.length,
        dateFrom: data.dateFrom,
        dateTo: data.dateTo,
        reason: data.reason,
      },
    );

    return { affected: ids.length };
  });

const getShiftsSchema = z.object({
  year: z.number(),
  month: z.number(),
});

export const getShiftsList = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => getShiftsSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    const isAdmin = roles.includes("admin");
    const isGestor = roles.includes("gestor");

    // Determine allowed units for gestores and professionals
    let allowedUnits: string[] = [];
    let myCategory: string | null = null;

    if (!isAdmin) {
      const { data: uu } = await supabaseAdmin
        .from("user_units")
        .select("unit_id")
        .eq("user_id", userId);
      allowedUnits = (uu ?? []).map((r: any) => r.unit_id);

      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("category")
        .eq("id", userId)
        .maybeSingle();
      myCategory = prof?.category ?? null;
    }

    const monthStart = `${data.year}-${String(data.month + 1).padStart(2, "0")}-01`;
    const nextMonth =
      data.month === 11
        ? `${data.year + 1}-01-01`
        : `${data.year}-${String(data.month + 2).padStart(2, "0")}-01`;

    if (!isAdmin && allowedUnits.length === 0) return [];

    let shiftsQuery = supabaseAdmin
      .from("shifts" as any)
      .select(
        "id, shift_date, start_time, end_time, shift_type, sector, status, cancel_reason, notes, unit_id, collaborator_id, collaborator:collaborators(full_name, cpf, category, avatar_url, user_id), unit:units(name)",
      )
      .gte("shift_date", monthStart)
      .lt("shift_date", nextMonth)
      .order("shift_date", { ascending: true })
      .order("start_time", { ascending: true })
      .limit(2000);

    if (!isAdmin) {
      shiftsQuery = shiftsQuery.in("unit_id", allowedUnits);
    }

    const { data: rawShifts, error } = await shiftsQuery;

    if (error) throw new Error(error.message);

    let shifts = (rawShifts as any[]) ?? [];

    if (!isAdmin) {
      if (isGestor) {
        shifts = shifts.filter((s) => allowedUnits.includes(s.unit_id));
      } else {
        // Profissional
        shifts = shifts.filter(
          (s) =>
            allowedUnits.includes(s.unit_id) &&
            (!s.collaborator?.category || !myCategory || s.collaborator?.category === myCategory),
        );
      }
    }

    return shifts;
  });
