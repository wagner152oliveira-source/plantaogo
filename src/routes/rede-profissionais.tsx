import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, Stethoscope, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_LABELS } from "@/lib/mock-data";

export const Route = createFileRoute("/rede-profissionais")({
  component: ProfessionalNetworkPage,
  head: () => ({ meta: [{ title: "Rede de Profissionais - PlantãoGo" }] }),
});

function ProfessionalNetworkPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const query = useQuery({
    queryKey: ["professional-network"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("collaborators")
        .select(
          "id, full_name, category, council, council_number, specialty, status, unit:units(name)",
        )
        .eq("status", "ativo")
        .order("full_name")
        .limit(500);
      if (error) throw new Error(error.message);
      return (data as any[]) ?? [];
    },
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return ((query.data as any[]) ?? []).filter((p) => {
      const matchesSearch =
        !term ||
        [p.full_name, p.council, p.council_number, p.specialty, p.unit?.name]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(term));
      const matchesCategory = !category || p.category === category;
      return matchesSearch && matchesCategory;
    });
  }, [query.data, search, category]);

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[1.75rem] bg-primary p-6 text-primary-foreground sm:p-8">
        <Badge className="mb-4 rounded-full border-white/15 bg-white/12 text-primary-foreground">
          Rede de profissionais da saúde
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight">Profissionais disponíveis</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/78">
          Consulte rapidamente profissionais ativos por categoria, unidade, conselho e
          especialidade.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, conselho, unidade ou especialidade"
              className="pl-9"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-full border bg-card px-4 text-sm font-semibold"
          >
            <option value="">Todas as categorias</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {query.isLoading ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Carregando rede...
            </CardContent>
          </Card>
        ) : rows.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center text-muted-foreground">
              <Users className="mx-auto mb-3 h-10 w-10 opacity-40" />
              <p className="text-sm">Nenhum profissional encontrado.</p>
            </CardContent>
          </Card>
        ) : (
          rows.map((p) => (
            <Card key={p.id}>
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-bold">{p.full_name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {CATEGORY_LABELS[p.category] ?? "Profissional"} · {p.unit?.name ?? "Unidade"}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {p.specialty && <Badge variant="secondary">{p.specialty}</Badge>}
                      {(p.council || p.council_number) && (
                        <Badge variant="outline">
                          {[p.council, p.council_number].filter(Boolean).join(" ")}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
