import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * List active units — public server function (no auth required).
 * Uses supabaseAdmin to bypass RLS so anon visitors on the
 * "Solicitar acesso" page can see the available units.
 */
export const listActiveUnits = createServerFn({ method: "GET" }).handler(
  async () => {
    const { data, error } = await supabaseAdmin
      .from("units")
      .select("id,name")
      .eq("active", true)
      .order("name");

    if (error) throw new Error(error.message);
    return data ?? [];
  },
);
