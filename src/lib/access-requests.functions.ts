import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const approveSchema = z.object({
  requestId: z.string().uuid(),
  role: z.enum(["admin", "gestor", "profissional"]).default("profissional"),
});

export const approveAccessRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => approveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Verifica papel admin/gestor
    const { data: rolesData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const roles = (rolesData ?? []).map((r) => r.role);
    if (!roles.includes("admin") && !roles.includes("gestor")) {
      throw new Error("Acesso negado");
    }

    // Carrega a solicitação
    const { data: req, error: reqErr } = await supabaseAdmin
      .from("access_requests")
      .select("*")
      .eq("id", data.requestId)
      .single();
    if (reqErr || !req) throw new Error("Solicitação não encontrada");
    if (req.status !== "pendente") throw new Error("Solicitação já processada");

    // Cria o usuário (auto-confirmado) com senha temporária aleatória
    const tempPassword = `Pl${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}!`;

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: req.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: req.full_name,
        cpf: req.cpf,
        category: req.category,
        specialty: req.specialty,
        council: req.council,
        phone: req.phone,
        role: data.role,
      },
    });
    if (createErr || !created.user) {
      throw new Error(createErr?.message || "Falha ao criar usuário");
    }

    // Garante o papel solicitado (o trigger pode ter usado default; sobrescrevemos)
    await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", created.user.id);
    await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: created.user.id, role: data.role });

    // Marca solicitação como aprovada
    await supabaseAdmin
      .from("access_requests")
      .update({
        status: "aprovada",
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.requestId);

    return { ok: true, email: req.email, tempPassword };
  });

const rejectSchema = z.object({
  requestId: z.string().uuid(),
  notes: z.string().max(500).optional(),
});

export const rejectAccessRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => rejectSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rolesData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const roles = (rolesData ?? []).map((r) => r.role);
    if (!roles.includes("admin") && !roles.includes("gestor")) {
      throw new Error("Acesso negado");
    }

    const { error } = await supabaseAdmin
      .from("access_requests")
      .update({
        status: "recusada",
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
        review_notes: data.notes ?? null,
      })
      .eq("id", data.requestId)
      .eq("status", "pendente");
    if (error) throw new Error(error.message);
    return { ok: true };
  });
