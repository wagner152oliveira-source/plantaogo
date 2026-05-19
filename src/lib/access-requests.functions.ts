import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendAccessApprovedEmail, sendWelcomeEmail } from "./email.server";

async function getRoles(supabase: any, userId: string): Promise<string[]> {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  return (data ?? []).map((r: any) => r.role);
}

async function audit(
  actorId: string,
  actorName: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  unitId: string | null,
  details: any,
) {
  await supabaseAdmin.from("audit_logs").insert({
    actor_id: actorId,
    actor_name: actorName,
    action,
    entity,
    entity_id: entityId,
    unit_id: unitId,
    details,
  });
}

async function findAuthUserByEmail(email: string) {
  let page = 1;
  while (true) {
    const {
      data: { users },
      error,
    } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 100 });
    if (error || !users || users.length === 0) return null;
    const found = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (found) return found;
    page++;
  }
}

const approveSchema = z.object({
  requestId: z.string().uuid(),
  role: z.enum(["admin", "gestor", "profissional"]),
  unitId: z.string().uuid(),
  category: z.enum(["medico", "enfermeiro", "tecnico_enfermagem", "fisioterapeuta", "outro"]),
  active: z.boolean().default(true),
});

export const approveAccessRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => approveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    const isAdmin = roles.includes("admin");
    const isGestor = roles.includes("gestor");
    if (!isAdmin && !isGestor) throw new Error("Acesso negado");

    // Only super admin can create admin/gestor accounts
    if (!isAdmin && (data.role === "admin" || data.role === "gestor")) {
      throw new Error("Apenas Super Administrador pode criar administradores");
    }

    const { data: req } = await supabaseAdmin
      .from("access_requests")
      .select("*")
      .eq("id", data.requestId)
      .single();
    if (!req) throw new Error("Solicitação não encontrada");
    if (req.status !== "pendente") throw new Error("Solicitação já processada");

    // Gestor can only approve for own units
    if (!isAdmin) {
      const { data: myUnits } = await supabase
        .from("user_units")
        .select("unit_id")
        .eq("user_id", userId);
      const allowed = (myUnits ?? []).map((u: any) => u.unit_id);
      if (!allowed.includes(data.unitId)) throw new Error("Você não administra esta unidade");
    }

    const tempPassword = `Pl${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}!`;
    let { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: req.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: req.full_name,
        cpf: req.cpf,
        category: data.category,
        council: req.council,
        phone: req.phone,
        role: data.role,
      },
    });
    let usedChosenPassword = false;
    if (createErr) {
      const existingUser = await findAuthUserByEmail(req.email);
      if (!existingUser) throw new Error(createErr.message);
      created = { user: existingUser } as any;
      usedChosenPassword = true;
      createErr = null;
    }
    if (!created.user) throw new Error("Falha ao criar usuário");

    const { error: authUpdateErr } = await supabaseAdmin.auth.admin.updateUserById(
      created.user.id,
      {
        email_confirm: true,
        user_metadata: {
          full_name: req.full_name,
          cpf: req.cpf,
          category: data.category,
          council: req.council,
          phone: req.phone,
          role: data.role,
          status: data.active ? "ativo" : "inativo",
        },
      },
    );
    if (authUpdateErr) throw new Error(authUpdateErr.message);

    // Override role + profile fields
    await supabaseAdmin.from("user_roles").delete().eq("user_id", created.user.id);
    await supabaseAdmin.from("user_roles").insert({ user_id: created.user.id, role: data.role });
    await supabaseAdmin
      .from("profiles")
      .update({
        full_name: req.full_name,
        cpf: req.cpf,
        council: req.council,
        phone: req.phone,
        category: data.category,
        status: data.active ? "ativo" : "inativo",
      })
      .eq("id", created.user.id);
    await supabaseAdmin
      .from("user_units")
      .insert({ user_id: created.user.id, unit_id: data.unitId });

    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await supabaseAdmin
      .from("access_requests")
      .update({
        status: "aprovada",
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
        unit_id: data.unitId,
        category: data.category,
      })
      .eq("id", data.requestId);

    await audit(
      userId,
      actor?.full_name ?? null,
      "approve_access_request",
      "user",
      created.user.id,
      data.unitId,
      {
        email: req.email,
        role: data.role,
        category: data.category,
      },
    );

    if (usedChosenPassword) {
      await sendAccessApprovedEmail(req.email, req.full_name);
    } else {
      await sendWelcomeEmail(req.email, req.full_name, tempPassword);
    }

    return {
      ok: true,
      email: req.email,
      tempPassword: usedChosenPassword ? null : tempPassword,
      usedChosenPassword,
    };
  });

const rejectSchema = z.object({
  requestId: z.string().uuid(),
  notes: z.string().trim().min(3, "Justificativa obrigatória").max(500),
});

export const rejectAccessRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => rejectSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin") && !roles.includes("gestor")) throw new Error("Acesso negado");

    const { data: req } = await supabaseAdmin
      .from("access_requests")
      .select("*")
      .eq("id", data.requestId)
      .single();
    if (!req) throw new Error("Solicitação não encontrada");

    const existingUser = await findAuthUserByEmail(req.email);
    if (existingUser) {
      await supabaseAdmin.from("profiles").update({ status: "inativo" }).eq("id", existingUser.id);
    }

    const { error } = await supabaseAdmin
      .from("access_requests")
      .update({
        status: "recusada",
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
        review_notes: data.notes,
      })
      .eq("id", data.requestId)
      .eq("status", "pendente");
    if (error) throw new Error(error.message);

    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await audit(
      userId,
      actor?.full_name ?? null,
      "reject_access_request",
      "access_request",
      data.requestId,
      req.unit_id,
      {
        email: req.email,
        reason: data.notes,
      },
    );
    return { ok: true };
  });

export const resendAccessPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ requestId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin") && !roles.includes("gestor")) throw new Error("Acesso negado");

    const { data: req } = await supabaseAdmin
      .from("access_requests")
      .select("*")
      .eq("id", data.requestId)
      .single();

    if (!req) throw new Error("Solicitação não encontrada");
    if (req.status !== "aprovada")
      throw new Error("Só é possível reenviar senha de solicitações aprovadas");

    // Encontrar o usuário pelo email
    // Supabase auth admin listUsers
    // Não tem um getUserByEmail direto, então usamos listUsers ou buscamos nos profiles.
    // Como profiles não tem email, vamos carregar os usuários:
    // Uma forma mais segura (já que listUsers não tem busca exata por email sempre na api js)
    // é iterar:
    let targetUserId: string | null = null;
    let page = 1;
    while (true) {
      const {
        data: { users },
        error,
      } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 100 });
      if (error || !users || users.length === 0) break;
      const found = users.find((u) => u.email === req.email);
      if (found) {
        targetUserId = found.id;
        break;
      }
      page++;
    }

    if (!targetUserId) {
      throw new Error("Usuário não encontrado no sistema. Ele pode ter sido excluído.");
    }

    const tempPassword = `Pl${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}!`;
    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
      password: tempPassword,
    });
    if (updateErr) throw new Error("Falha ao redefinir a senha do usuário");

    await sendWelcomeEmail(req.email, req.full_name, tempPassword);

    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();

    await audit(
      userId,
      actor?.full_name ?? null,
      "resend_access_password",
      "user",
      targetUserId,
      req.unit_id,
      { email: req.email },
    );

    return { ok: true, email: req.email };
  });

// =========== Units ===========
const upsertUnitSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(150),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  active: z.boolean().default(true),
});

export const upsertUnit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => upsertUnitSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin"))
      throw new Error("Apenas Super Administrador pode gerenciar unidades");

    const payload = { name: data.name, address: data.address || null, active: data.active };
    let result;
    if (data.id) {
      const { data: row, error } = await supabaseAdmin
        .from("units")
        .update(payload)
        .eq("id", data.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      result = row;
    } else {
      const { data: row, error } = await supabaseAdmin
        .from("units")
        .insert(payload)
        .select()
        .single();
      if (error) throw new Error(error.message);
      result = row;
    }
    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await audit(
      userId,
      actor?.full_name ?? null,
      data.id ? "update_unit" : "create_unit",
      "unit",
      result.id,
      result.id,
      payload,
    );
    return result;
  });

// =========== Users management ===========
const setUserRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["admin", "gestor", "profissional"]),
});
export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => setUserRoleSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin")) throw new Error("Apenas Super Administrador");

    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("user_roles").insert({ user_id: data.userId, role: data.role });
    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await audit(userId, actor?.full_name ?? null, "set_user_role", "user", data.userId, null, {
      role: data.role,
    });
    return { ok: true };
  });

const setUserUnitsSchema = z.object({
  userId: z.string().uuid(),
  unitIds: z.array(z.string().uuid()).max(50),
});
export const setUserUnits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => setUserUnitsSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin")) throw new Error("Apenas Super Administrador");

    await supabaseAdmin.from("user_units").delete().eq("user_id", data.userId);
    if (data.unitIds.length > 0) {
      await supabaseAdmin
        .from("user_units")
        .insert(data.unitIds.map((unit_id) => ({ user_id: data.userId, unit_id })));
    }
    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await audit(userId, actor?.full_name ?? null, "set_user_units", "user", data.userId, null, {
      unitIds: data.unitIds,
    });
    return { ok: true };
  });

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  full_name: z.string().trim().min(2).max(200).optional(),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  category: z
    .enum(["medico", "enfermeiro", "tecnico_enfermagem", "fisioterapeuta", "outro"])
    .optional(),
  council: z.string().trim().max(50).optional().or(z.literal("")),
  status: z.enum(["ativo", "inativo"]).optional(),
});
export const updateUserProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => updateUserSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin")) throw new Error("Apenas Super Administrador");

    const patch: any = {};
    for (const k of ["full_name", "phone", "category", "council", "status"] as const) {
      if (data[k] !== undefined) patch[k] = (data[k] as string) || null;
    }
    const { error } = await supabaseAdmin.from("profiles").update(patch).eq("id", data.userId);
    if (error) throw new Error(error.message);
    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await audit(userId, actor?.full_name ?? null, "update_user", "user", data.userId, null, patch);
    return { ok: true };
  });

// Create a Unit Administrator directly (super admin only)
const createUnitAdminSchema = z.object({
  full_name: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(255),
  cpf: z.string().trim().min(11).max(20),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  unitId: z.string().uuid(),
});
export const createUnitAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => createUnitAdminSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin"))
      throw new Error("Apenas Super Administrador pode criar administradores de unidade");

    const tempPassword = `Pl${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}!`;
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: data.full_name,
        cpf: data.cpf,
        phone: data.phone,
        role: "gestor",
      },
    });
    if (error || !created.user) throw new Error(error?.message || "Falha ao criar");

    await supabaseAdmin.from("user_roles").delete().eq("user_id", created.user.id);
    await supabaseAdmin.from("user_roles").insert({ user_id: created.user.id, role: "gestor" });
    await supabaseAdmin
      .from("user_units")
      .insert({ user_id: created.user.id, unit_id: data.unitId });

    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await audit(
      userId,
      actor?.full_name ?? null,
      "create_unit_admin",
      "user",
      created.user.id,
      data.unitId,
      { email: data.email },
    );

    // Send the password via email
    await sendWelcomeEmail(data.email, data.full_name, tempPassword);

    return { ok: true, email: data.email, tempPassword };
  });

const resetUserPasswordSchema = z.object({
  userId: z.string().uuid(),
  password: z.string().trim().min(6).max(72).optional().or(z.literal("")),
});

export const resetUserPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => resetUserPasswordSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const roles = await getRoles(supabase, userId);
    if (!roles.includes("admin"))
      throw new Error("Apenas Super Administrador pode alterar senhas manualmente");

    const { data: userResp, error: userErr } = await supabaseAdmin.auth.admin.getUserById(
      data.userId,
    );
    if (userErr || !userResp.user) throw new Error("Usuário não encontrado");

    const manualPassword = data.password?.trim();
    const tempPassword =
      manualPassword || `Pl${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}!`;
    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      password: tempPassword,
      email_confirm: true,
    });
    if (updateErr) throw new Error("Falha ao redefinir a senha");

    const { data: actor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();

    await audit(
      userId,
      actor?.full_name ?? null,
      "admin_reset_password",
      "user",
      data.userId,
      null,
      {
        admin_forced: true,
        delivery: "manual",
        generated: !manualPassword,
      },
    );

    return { ok: true, tempPassword, email: userResp.user.email, generated: !manualPassword };
  });
