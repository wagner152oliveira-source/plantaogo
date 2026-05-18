import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function getRoles(client: any, userId: string): Promise<string[]> {
  const { data } = await client.from("user_roles").select("role").eq("user_id", userId);
  return (data ?? []).map((r: any) => r.role);
}

async function canManageUnit(client: any, userId: string, unitId: string) {
  const roles = await getRoles(client, userId);
  if (roles.includes("admin")) return true;
  if (!roles.includes("gestor")) return false;
  const { data } = await client
    .from("user_units")
    .select("unit_id")
    .eq("user_id", userId)
    .eq("unit_id", unitId);
  return (data?.length ?? 0) > 0;
}

async function audit(
  actorId: string,
  action: string,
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
    entity: "unit_sector",
    entity_id: entityId,
    unit_id: unitId,
    details,
  });
}

export const listSectors = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        unitId: z.string().uuid(),
        onlyActive: z.boolean().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    let q = supabaseAdmin
      .from("unit_sectors")
      .select("id, name, description, active, created_at, updated_at")
      .eq("unit_id", data.unitId)
      .order("name");
    if (data.onlyActive) q = q.eq("active", true);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const upsertSector = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        id: z.string().uuid().optional(),
        unitId: z.string().uuid(),
        name: z.string().trim().min(2).max(100),
        description: z.string().trim().max(500).optional().nullable(),
        active: z.boolean().default(true),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!(await canManageUnit(supabase, userId, data.unitId))) {
      throw new Error("Sem permissão para esta unidade");
    }

    const { data: dupRows } = await supabaseAdmin
      .from("unit_sectors")
      .select("id, name")
      .eq("unit_id", data.unitId);
    const norm = data.name.trim().toLowerCase();
    const conflict = (dupRows ?? []).find(
      (r: any) => r.name.toLowerCase() === norm && r.id !== data.id,
    );
    if (conflict) throw new Error("Já existe um setor com esse nome nesta unidade");

    if (data.id) {
      const { data: before } = await supabaseAdmin
        .from("unit_sectors")
        .select("*")
        .eq("id", data.id)
        .maybeSingle();
      const { data: row, error } = await supabaseAdmin
        .from("unit_sectors")
        .update({
          name: data.name.trim(),
          description: data.description?.trim() || null,
          active: data.active,
        })
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      if (before && before.name !== row.name) {
        await supabaseAdmin
          .from("shifts")
          .update({ sector: row.name })
          .eq("unit_id", data.unitId)
          .eq("sector", before.name);
      }

      await audit(userId, "update_sector", row.id, data.unitId, { before, after: row });
      return row;
    }

    const { data: row, error } = await supabaseAdmin
      .from("unit_sectors")
      .insert({
        unit_id: data.unitId,
        name: data.name.trim(),
        description: data.description?.trim() || null,
        active: data.active,
        created_by: userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await audit(userId, "create_sector", row.id, data.unitId, { row });
    return row;
  });

export const deleteSector = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabaseAdmin
      .from("unit_sectors")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Setor não encontrado");
    if (!(await canManageUnit(supabase, userId, row.unit_id))) {
      throw new Error("Sem permissão para esta unidade");
    }
    const { error } = await supabaseAdmin.from("unit_sectors").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(userId, "delete_sector", row.id, row.unit_id, { row });
    return { ok: true };
  });
