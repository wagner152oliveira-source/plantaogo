import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function getCollaboratorByUserId(userId: string) {
  const { data } = await supabaseAdmin
    .from("collaborators")
    .select("id, full_name, category, unit_id, user_id, status")
    .eq("user_id", userId)
    .eq("status", "ativo")
    .maybeSingle();
  return data;
}

async function getUserRoles(userId: string) {
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  return ((data ?? []) as Array<{ role: string }>).map((r) => r.role);
}

async function userCanManageUnit(userId: string, unitId: string, roles: string[]) {
  if (roles.includes("admin")) return true;
  if (!roles.includes("gestor")) return false;

  const { data } = await supabaseAdmin
    .from("user_units")
    .select("unit_id")
    .eq("user_id", userId)
    .eq("unit_id", unitId)
    .maybeSingle();

  return Boolean(data);
}

function toMin(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function overlaps(a1: string, a2: string, b1: string, b2: string) {
  const aS = toMin(a1);
  let aE = toMin(a2);
  const bS = toMin(b1);
  let bE = toMin(b2);
  if (aE <= aS) aE += 24 * 60;
  if (bE <= bS) bE += 24 * 60;
  return aS < bE && bS < aE;
}

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function assertFutureOrTodayShift(shiftDate: string) {
  if (shiftDate < todayIso()) {
    throw new Error("Não é permitido trocar ou repassar plantões de dias passados");
  }
}

function isMissingRelationError(error: any) {
  const message = String(error?.message ?? "");
  return (
    error?.code === "PGRST205" ||
    message.includes("schema cache") ||
    message.includes("does not exist")
  );
}

function pendingMigrationMessage(moduleName: string) {
  return `O módulo de ${moduleName} está pronto no app, mas a tabela ainda não foi aplicada no banco. Aplique as migrations do Supabase antes de usar esta ação.`;
}

async function hasShiftConflict(collaboratorId: string, shift: any, ignoreShiftId?: string) {
  let query = supabaseAdmin
    .from("shifts")
    .select("id, start_time, end_time")
    .eq("collaborator_id", collaboratorId)
    .eq("shift_date", shift.shift_date)
    .eq("status", "ativo");

  if (ignoreShiftId) query = query.neq("id", ignoreShiftId);

  const { data } = await query;
  return (data ?? []).some((s: any) =>
    overlaps(shift.start_time, shift.end_time, s.start_time, s.end_time),
  );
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

/**
 * Solicitar troca de plantão.
 * O profissional logado solicita que `targetId` assuma seu plantão `shiftId`.
 */
export const requestShiftSwap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        shiftId: z.string().uuid(),
        targetId: z.string().uuid(),
        reason: z.string().max(500).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const roles = await getUserRoles(userId);

    // Buscar o plantão
    const { data: shift } = await supabaseAdmin
      .from("shifts")
      .select(
        "id, collaborator_id, unit_id, shift_date, start_time, end_time, sector, status, shift_type",
      )
      .eq("id", data.shiftId)
      .maybeSingle();
    if (!shift) throw new Error("Plantão não encontrado");
    if (shift.status !== "ativo") throw new Error("Plantão não está ativo");
    assertFutureOrTodayShift(shift.shift_date);
    const canManage = await userCanManageUnit(userId, shift.unit_id, roles);

    // Verificar que o target existe e é da mesma categoria e unidade
    const { data: target } = await supabaseAdmin
      .from("collaborators")
      .select("id, full_name, category, unit_id, status")
      .eq("id", data.targetId)
      .eq("status", "ativo")
      .maybeSingle();
    if (!target) throw new Error("Profissional alvo não encontrado ou inativo");
    if (target.unit_id !== shift.unit_id) {
      throw new Error("O profissional deve ser da mesma unidade de saúde");
    }

    const { data: currentOwner } = await supabaseAdmin
      .from("collaborators")
      .select("id, full_name, category")
      .eq("id", shift.collaborator_id)
      .maybeSingle();
    if (!currentOwner) throw new Error("Profissional atual do plantão não encontrado");
    if (target.id === currentOwner.id) {
      throw new Error("Selecione um profissional diferente do atual");
    }
    if (currentOwner.category && target.category && currentOwner.category !== target.category) {
      throw new Error("O profissional deve ser da mesma categoria");
    }

    // Gestor da unidade e superadmin fazem a troca diretamente, sem depender da fila de solicitações.
    if (canManage) {
      const { data: conflicts } = await supabaseAdmin
        .from("shifts")
        .select("id, start_time, end_time")
        .eq("collaborator_id", target.id)
        .eq("shift_date", shift.shift_date)
        .eq("status", "ativo")
        .neq("id", data.shiftId);

      const hasConflict = (conflicts ?? []).some((s: any) =>
        overlaps(shift.start_time, shift.end_time, s.start_time, s.end_time),
      );
      if (hasConflict) {
        throw new Error(
          "Conflito de horário detectado — profissional já tem plantão nesse horário",
        );
      }

      const { error: swapErr } = await supabaseAdmin
        .from("shifts")
        .update({ collaborator_id: target.id })
        .eq("id", data.shiftId);
      if (swapErr) throw new Error(swapErr.message);

      await audit(userId, "direct_shift_swap", "shift", data.shiftId, shift.unit_id, {
        shift_id: data.shiftId,
        shift_date: shift.shift_date,
        from_collaborator: currentOwner.full_name,
        to_collaborator: target.full_name,
        actor_role: roles.includes("admin") ? "admin" : "gestor",
        reason: data.reason || null,
      });

      return { ok: true, mode: "direct" };
    }

    // Buscar collaborator do usuário logado
    const requester = await getCollaboratorByUserId(userId);
    if (!requester) throw new Error("Seu cadastro de profissional não foi encontrado");

    // Garantir que o profissional é dono do plantão
    if (shift.collaborator_id !== requester.id) {
      throw new Error("Você só pode solicitar troca de seus próprios plantões");
    }

    // Verificar que não há solicitação pendente para o mesmo plantão/target
    const { data: existing, error: existingErr } = await supabaseAdmin
      .from("shift_swap_requests" as any)
      .select("id")
      .eq("shift_id", data.shiftId)
      .eq("target_id", data.targetId)
      .eq("status", "pendente");
    if (existingErr) {
      throw new Error(
        "O módulo de solicitações de troca ainda não está aplicado no banco. Gestores podem fazer troca direta; para solicitações entre profissionais, sincronize as migrations.",
      );
    }
    if ((existing?.length ?? 0) > 0) {
      throw new Error("Já existe uma solicitação de troca pendente para este profissional");
    }

    // Criar solicitação
    const { data: created, error } = await (
      supabaseAdmin.from("shift_swap_requests" as any).insert({
        shift_id: data.shiftId,
        requester_id: requester.id,
        target_id: data.targetId,
        reason: data.reason || null,
        status: "pendente",
      }) as any
    )
      .select("id")
      .single();
    if (error) {
      throw new Error(
        "O módulo de solicitações de troca ainda não está aplicado no banco. Gestores podem fazer troca direta; para solicitações entre profissionais, sincronize as migrations.",
      );
    }

    await audit(
      userId,
      "request_shift_swap",
      "shift_swap_request",
      (created as any).id,
      shift.unit_id,
      {
        shift_id: data.shiftId,
        shift_date: shift.shift_date,
        requester: requester.full_name,
        target: target.full_name,
      },
    );

    return { id: created.id };
  });

/**
 * Responder a uma solicitação de troca (aceitar ou recusar).
 * Apenas o profissional alvo pode responder.
 */
export const respondShiftSwap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        requestId: z.string().uuid(),
        accept: z.boolean(),
        note: z.string().max(500).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;

    const target = await getCollaboratorByUserId(userId);
    if (!target) throw new Error("Seu cadastro de profissional não foi encontrado");

    // Buscar a solicitação
    const { data: req } = (await supabaseAdmin
      .from("shift_swap_requests" as any)
      .select("id, shift_id, requester_id, target_id, status")
      .eq("id", data.requestId)
      .maybeSingle()) as any;
    if (!req) throw new Error("Solicitação não encontrada");
    if ((req as any).status !== "pendente") throw new Error("Solicitação já foi respondida");

    // Verificar que o usuário é o target
    if ((req as any).target_id !== target.id) {
      throw new Error("Apenas o profissional alvo pode responder à solicitação");
    }

    const newStatus = data.accept ? "aceita" : "recusada";

    // Atualizar status da solicitação
    const { error: updateErr } = await supabaseAdmin
      .from("shift_swap_requests" as any)
      .update({
        status: newStatus,
        response_note: data.note || null,
        responded_at: new Date().toISOString(),
      } as any)
      .eq("id", data.requestId);
    if (updateErr) throw new Error(updateErr.message);

    // Se aceita, trocar o collaborator_id do plantão
    if (data.accept) {
      const { data: shift } = await supabaseAdmin
        .from("shifts")
        .select("id, collaborator_id, unit_id, shift_date, start_time, end_time")
        .eq("id", (req as any).shift_id)
        .maybeSingle();
      if (!shift) throw new Error("Plantão não encontrado");
      assertFutureOrTodayShift(shift.shift_date);

      // Verificar conflito de horário do target nesse dia
      const { data: conflicts } = await supabaseAdmin
        .from("shifts")
        .select("id, start_time, end_time")
        .eq("collaborator_id", target.id)
        .eq("shift_date", shift.shift_date)
        .eq("status", "ativo");

      const hasConflict = (conflicts ?? []).some((s: any) =>
        overlaps(shift.start_time, shift.end_time, s.start_time, s.end_time),
      );
      if (hasConflict) {
        // Reverter status
        await supabaseAdmin
          .from("shift_swap_requests" as any)
          .update({ status: "pendente", response_note: null, responded_at: null } as any)
          .eq("id", data.requestId);
        throw new Error("Conflito de horário detectado — você já tem plantão nesse horário");
      }

      // Efetuar troca
      const { error: swapErr } = await supabaseAdmin
        .from("shifts")
        .update({ collaborator_id: target.id })
        .eq("id", (req as any).shift_id);
      if (swapErr) throw new Error(swapErr.message);

      // Cancelar outras solicitações pendentes do mesmo plantão
      await supabaseAdmin
        .from("shift_swap_requests" as any)
        .update({
          status: "cancelada",
          response_note: "Troca aceita por outro profissional",
        } as any)
        .eq("shift_id", (req as any).shift_id)
        .eq("status", "pendente")
        .neq("id", data.requestId);

      await audit(
        userId,
        "accept_shift_swap",
        "shift_swap_request",
        data.requestId,
        shift.unit_id,
        {
          shift_id: (req as any).shift_id,
          shift_date: shift.shift_date,
          from_collaborator: (req as any).requester_id,
          to_collaborator: target.id,
        },
      );
    } else {
      await audit(userId, "reject_shift_swap", "shift_swap_request", data.requestId, null, {
        shift_id: (req as any).shift_id,
      });
    }

    return { ok: true, status: newStatus };
  });

/**
 * Cancelar uma solicitação pendente. Apenas o solicitante pode cancelar.
 */
export const cancelSwapRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ requestId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { userId } = context;

    const requester = await getCollaboratorByUserId(userId);
    if (!requester) throw new Error("Seu cadastro de profissional não foi encontrado");

    const { data: req } = (await supabaseAdmin
      .from("shift_swap_requests" as any)
      .select("id, requester_id, status, shift_id")
      .eq("id", data.requestId)
      .maybeSingle()) as any;
    if (!req) throw new Error("Solicitação não encontrada");
    if ((req as any).requester_id !== requester.id)
      throw new Error("Apenas o solicitante pode cancelar");
    if ((req as any).status !== "pendente") throw new Error("Solicitação já foi respondida");

    const { error } = await supabaseAdmin
      .from("shift_swap_requests" as any)
      .update({ status: "cancelada" } as any)
      .eq("id", data.requestId);
    if (error) throw new Error(error.message);

    await audit(userId, "cancel_shift_swap", "shift_swap_request", data.requestId, null, {
      shift_id: (req as any).shift_id,
    });

    return { ok: true };
  });

export const getSwapCandidatesList = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ shiftId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { userId } = context;

    // Check if the user is authorized for the shift
    const { data: shift } = await supabaseAdmin
      .from("shifts")
      .select(
        "id, unit_id, collaborator_id, shift_date, start_time, end_time, collaborator:collaborators(category)",
      )
      .eq("id", data.shiftId)
      .single();

    if (!shift) throw new Error("Plantão não encontrado");
    assertFutureOrTodayShift(shift.shift_date);

    const roles = await getUserRoles(userId);
    const canManage = await userCanManageUnit(userId, shift.unit_id, roles);
    if (!canManage) {
      const requester = await getCollaboratorByUserId(userId);
      if (!requester || requester.id !== shift.collaborator_id) {
        throw new Error("Sem permissão para trocar este plantão");
      }
    }

    // Fetch all active collaborators in the same unit
    let q = supabaseAdmin
      .from("collaborators")
      .select("id, full_name, category, avatar_url, status, unit_id, unit:units(name)")
      .eq("status", "ativo")
      .eq("unit_id", shift.unit_id)
      .order("full_name", { ascending: true })
      .limit(1000);

    if (shift.collaborator?.category) {
      q = q.eq("category", shift.collaborator.category);
    }

    const { data: collabs, error: collabsErr } = await q;
    if (collabsErr) throw new Error("Falha ao buscar profissionais: " + collabsErr.message);

    // Filter out the current shift owner
    const candidates = ((collabs as any[]) ?? []).filter(
      (c: any) => c.id !== shift.collaborator_id,
    );

    if (candidates.length === 0) return [];

    // Check conflicts for the same day
    const candidateIds = candidates.map((c: any) => c.id);
    const { data: dayShifts } = await supabaseAdmin
      .from("shifts")
      .select("collaborator_id, start_time, end_time, sector, status, unit_id")
      .eq("shift_date", shift.shift_date)
      .neq("status", "cancelado")
      .in("collaborator_id", candidateIds);

    const shiftsToCompare = (dayShifts as any[]) ?? [];

    const list = candidates.map((c: any) => {
      const conflict = shiftsToCompare.find(
        (s) =>
          s.collaborator_id === c.id &&
          overlaps(shift.start_time, shift.end_time, s.start_time, s.end_time),
      );

      return {
        id: c.id,
        full_name: c.full_name,
        category: c.category,
        avatar_url: c.avatar_url,
        unit_id: c.unit_id ?? null,
        unit_name: c.unit?.name ?? null,
        available: !conflict,
        conflict: conflict
          ? {
              start_time: conflict.start_time as string,
              end_time: conflict.end_time as string,
              sector: conflict.sector as string,
            }
          : undefined,
      };
    });

    return list;
  });

export const requestShiftHandoff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z.object({ shiftId: z.string().uuid(), reason: z.string().max(500).optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const requester = await getCollaboratorByUserId(userId);
    if (!requester) throw new Error("Seu cadastro de profissional não foi encontrado");

    const { data: shift } = await supabaseAdmin
      .from("shifts")
      .select("id, collaborator_id, unit_id, shift_date, start_time, end_time, sector, status")
      .eq("id", data.shiftId)
      .maybeSingle();
    if (!shift) throw new Error("Plantão não encontrado");
    if (shift.status !== "ativo") throw new Error("Plantão não está ativo");
    assertFutureOrTodayShift(shift.shift_date);
    if (shift.collaborator_id !== requester.id) {
      throw new Error("Você só pode repassar seus próprios plantões");
    }

    const { data: existing, error: existingErr } = await supabaseAdmin
      .from("shift_handoff_requests" as any)
      .select("id")
      .eq("shift_id", data.shiftId)
      .in("status", ["aberto", "aguardando_aprovacao"]);
    if (existingErr) {
      if (isMissingRelationError(existingErr)) throw new Error(pendingMigrationMessage("repasse"));
      throw new Error(existingErr.message);
    }
    if ((existing?.length ?? 0) > 0) {
      throw new Error("Este plantão já possui um repasse em andamento");
    }

    const { data: created, error } = await (
      supabaseAdmin.from("shift_handoff_requests" as any).insert({
        shift_id: data.shiftId,
        requester_id: requester.id,
        reason: data.reason || null,
        status: "aberto",
      }) as any
    )
      .select("id")
      .single();
    if (error) {
      if (isMissingRelationError(error)) throw new Error(pendingMigrationMessage("repasse"));
      throw new Error(error.message);
    }

    await audit(
      userId,
      "request_shift_handoff",
      "shift_handoff_request",
      created.id,
      shift.unit_id,
      {
        shift_id: data.shiftId,
        shift_date: shift.shift_date,
        requester: requester.full_name,
        reason: data.reason || null,
      },
    );

    return { id: created.id };
  });

export const claimShiftHandoff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z.object({ requestId: z.string().uuid(), note: z.string().max(500).optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const claimant = await getCollaboratorByUserId(userId);
    if (!claimant) throw new Error("Seu cadastro de profissional não foi encontrado");

    const { data: req } = (await supabaseAdmin
      .from("shift_handoff_requests" as any)
      .select(
        "id, shift_id, requester_id, claimed_by_id, status, shift:shifts(id, collaborator_id, unit_id, shift_date, start_time, end_time, status, collaborator:collaborators(category))",
      )
      .eq("id", data.requestId)
      .maybeSingle()) as any;
    if (!req) throw new Error("Repasse não encontrado");
    if (req.status !== "aberto") throw new Error("Este repasse não está mais disponível");
    if (req.requester_id === claimant.id)
      throw new Error("Você não pode assumir seu próprio repasse");

    const shift = Array.isArray(req.shift) ? req.shift[0] : req.shift;
    if (!shift) throw new Error("Plantão não encontrado");
    if (shift.status !== "ativo") throw new Error("Plantão não está ativo");
    assertFutureOrTodayShift(shift.shift_date);
    if (claimant.unit_id !== shift.unit_id) {
      throw new Error("Você precisa ser da mesma unidade para assumir este plantão");
    }
    const ownerCategory = Array.isArray(shift.collaborator)
      ? shift.collaborator[0]?.category
      : shift.collaborator?.category;
    if (ownerCategory && claimant.category && ownerCategory !== claimant.category) {
      throw new Error("Você precisa ser da mesma categoria para assumir este plantão");
    }
    if (await hasShiftConflict(claimant.id, shift, shift.id)) {
      throw new Error("Conflito de horário detectado — você já tem plantão nesse horário");
    }

    const { error } = await supabaseAdmin
      .from("shift_handoff_requests" as any)
      .update({
        claimed_by_id: claimant.id,
        claim_note: data.note || null,
        status: "aguardando_aprovacao",
        claimed_at: new Date().toISOString(),
      } as any)
      .eq("id", data.requestId)
      .eq("status", "aberto");
    if (error) throw new Error(error.message);

    await audit(
      userId,
      "claim_shift_handoff",
      "shift_handoff_request",
      data.requestId,
      shift.unit_id,
      {
        shift_id: shift.id,
        shift_date: shift.shift_date,
        claimed_by: claimant.full_name,
        note: data.note || null,
      },
    );

    return { ok: true };
  });

export const reviewShiftHandoff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        requestId: z.string().uuid(),
        approve: z.boolean(),
        note: z.string().max(500).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const roles = await getUserRoles(userId);

    const { data: req } = (await supabaseAdmin
      .from("shift_handoff_requests" as any)
      .select(
        "id, shift_id, requester_id, claimed_by_id, status, shift:shifts(id, collaborator_id, unit_id, shift_date, start_time, end_time, status)",
      )
      .eq("id", data.requestId)
      .maybeSingle()) as any;
    if (!req) throw new Error("Repasse não encontrado");
    if (req.status !== "aguardando_aprovacao") {
      throw new Error("Este repasse não está aguardando aprovação");
    }
    if (!req.claimed_by_id) throw new Error("Nenhum profissional assumiu este repasse");

    const shift = Array.isArray(req.shift) ? req.shift[0] : req.shift;
    if (!shift) throw new Error("Plantão não encontrado");
    assertFutureOrTodayShift(shift.shift_date);
    if (!(await userCanManageUnit(userId, shift.unit_id, roles))) {
      throw new Error("Sem permissão para aprovar repasses desta unidade");
    }

    if (!data.approve) {
      const { error } = await supabaseAdmin
        .from("shift_handoff_requests" as any)
        .update({
          status: "recusado",
          manager_note: data.note || null,
          decided_by: userId,
          decided_at: new Date().toISOString(),
        } as any)
        .eq("id", data.requestId);
      if (error) throw new Error(error.message);

      await audit(
        userId,
        "reject_shift_handoff",
        "shift_handoff_request",
        data.requestId,
        shift.unit_id,
        {
          shift_id: shift.id,
          shift_date: shift.shift_date,
          claimed_by: req.claimed_by_id,
          note: data.note || null,
        },
      );

      return { ok: true, status: "recusado" };
    }

    if (await hasShiftConflict(req.claimed_by_id, shift, shift.id)) {
      throw new Error("Conflito de horário detectado — profissional já tem plantão nesse horário");
    }

    const { error: shiftErr } = await supabaseAdmin
      .from("shifts")
      .update({ collaborator_id: req.claimed_by_id })
      .eq("id", shift.id);
    if (shiftErr) throw new Error(shiftErr.message);

    const { error } = await supabaseAdmin
      .from("shift_handoff_requests" as any)
      .update({
        status: "aprovado",
        manager_note: data.note || null,
        decided_by: userId,
        decided_at: new Date().toISOString(),
      } as any)
      .eq("id", data.requestId);
    if (error) throw new Error(error.message);

    await supabaseAdmin
      .from("shift_handoff_requests" as any)
      .update({
        status: "cancelado",
        manager_note: "Repasse aprovado para outro profissional",
      } as any)
      .eq("shift_id", shift.id)
      .in("status", ["aberto", "aguardando_aprovacao"])
      .neq("id", data.requestId);

    await audit(
      userId,
      "approve_shift_handoff",
      "shift_handoff_request",
      data.requestId,
      shift.unit_id,
      {
        shift_id: shift.id,
        shift_date: shift.shift_date,
        from_collaborator: req.requester_id,
        to_collaborator: req.claimed_by_id,
        note: data.note || null,
      },
    );

    return { ok: true, status: "aprovado" };
  });

export const cancelHandoffRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ requestId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const requester = await getCollaboratorByUserId(userId);
    if (!requester) throw new Error("Seu cadastro de profissional não foi encontrado");

    const { data: req } = (await supabaseAdmin
      .from("shift_handoff_requests" as any)
      .select("id, requester_id, status, shift_id")
      .eq("id", data.requestId)
      .maybeSingle()) as any;
    if (!req) throw new Error("Repasse não encontrado");
    if (req.requester_id !== requester.id) throw new Error("Apenas o solicitante pode cancelar");
    if (!["aberto", "aguardando_aprovacao"].includes(req.status)) {
      throw new Error("Este repasse não pode mais ser cancelado");
    }

    const { error } = await supabaseAdmin
      .from("shift_handoff_requests" as any)
      .update({ status: "cancelado" } as any)
      .eq("id", data.requestId);
    if (error) throw new Error(error.message);

    await audit(userId, "cancel_shift_handoff", "shift_handoff_request", data.requestId, null, {
      shift_id: req.shift_id,
    });

    return { ok: true };
  });
