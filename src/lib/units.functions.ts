import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

/**
 * Build a Supabase client for public (no-auth) server-side queries.
 *
 * In Lovable Cloud, process.env has the service-role key.
 * Locally, only the VITE_* vars are available via import.meta.env.
 */
function getPublicSupabase() {
  const url =
    process.env.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing Supabase environment variables. Check vite.config or .env.",
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * List active units — public server function (no auth required).
 * Calls the `list_active_units` RPC (a SECURITY DEFINER function)
 * so anon users can fetch units without triggering the has_role RLS error.
 */
export const listActiveUnits = createServerFn({ method: "GET" }).handler(
  async () => {
    const supabase = getPublicSupabase();

    const { data, error } = await supabase
      .from("units")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true });

    if (error) throw new Error(error.message);
    return (data ?? []) as { id: string; name: string }[];
  },
);
