import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "gestor" | "profissional";

export interface AuthState {
  session: Session | null;
  user: User | null;
  roles: AppRole[];
  profile: { full_name: string | null; status: string | null } | null;
  loading: boolean;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) qc.removeQueries({ queryKey: ["auth"] });
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, [qc]);

  const uid = session?.user?.id;

  const { data, isLoading: loadingProfile } = useQuery({
    enabled: !!uid,
    queryKey: ["auth", "me", uid],
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    queryFn: async () => {
      const [{ data: r }, { data: p }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", uid!),
        supabase.from("profiles").select("full_name, status").eq("id", uid!).maybeSingle(),
      ]);
      return {
        roles: (r ?? []).map((x) => x.role as AppRole),
        profile: p ?? null,
      };
    },
  });

  return {
    session,
    user: session?.user ?? null,
    roles: data?.roles ?? [],
    profile: data?.profile ?? null,
    loading: loading || Boolean(uid && loadingProfile),
  };
}
