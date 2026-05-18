import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import { Search, Users as UsersIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_LABELS } from "@/lib/mock-data";

export const Route = createFileRoute("/profissionais")({
  component: UsersPage,
  head: () => ({ meta: [{ title: "Profissionais — PlantãoGo" }] }),
});

interface Row {
  id: string;
  full_name: string;
  category: string | null;
  specialty: string | null;
  council: string | null;
  phone: string | null;
  status: string;
}

function UsersPage() {
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, category, specialty, council, phone, status")
        .order("full_name");
      setRows(data ?? []);
      setLoading(false);
    })();
  }, []);

  const filtered = rows.filter(
    (u) =>
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (u.specialty ?? "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profissionais</h1>
        <p className="text-muted-foreground text-sm mt-1">Cadastro de profissionais de saúde</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou especialidade..."
          className="w-full h-10 pl-10 pr-4 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Carregando...</p>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <UsersIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Nenhum profissional cadastrado.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left p-3 font-medium text-muted-foreground">Nome</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Categoria</th>
                    <th className="text-left p-3 font-medium text-muted-foreground hidden md:table-cell">Especialidade</th>
                    <th className="text-left p-3 font-medium text-muted-foreground hidden lg:table-cell">Conselho</th>
                    <th className="text-left p-3 font-medium text-muted-foreground hidden lg:table-cell">Telefone</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr key={u.id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="p-3 font-medium">{u.full_name}</td>
                      <td className="p-3 text-muted-foreground">{u.category ? CATEGORY_LABELS[u.category] ?? u.category : "—"}</td>
                      <td className="p-3 text-muted-foreground hidden md:table-cell">{u.specialty || "—"}</td>
                      <td className="p-3 text-muted-foreground hidden lg:table-cell">{u.council || "—"}</td>
                      <td className="p-3 text-muted-foreground hidden lg:table-cell">{u.phone || "—"}</td>
                      <td className="p-3">
                        <Badge variant={u.status === "ativo" ? "success" : "secondary"}>
                          {u.status === "ativo" ? "Ativo" : "Inativo"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
