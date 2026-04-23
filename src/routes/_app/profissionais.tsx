import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mockUsers, CATEGORY_LABELS } from "@/lib/mock-data";
import { Plus, Search } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/_app/profissionais")({
  component: UsersPage,
  head: () => ({
    meta: [{ title: "Profissionais — PlantãoGo" }],
  }),
});

function UsersPage() {
  const [search, setSearch] = useState("");
  const filtered = mockUsers.filter(
    (u) => u.name.toLowerCase().includes(search.toLowerCase()) || u.specialty.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Profissionais</h1>
          <p className="text-muted-foreground text-sm mt-1">Cadastro de profissionais de saúde</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" /> Novo Profissional
        </Button>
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
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left p-3 font-medium text-muted-foreground">Nome</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Categoria</th>
                  <th className="text-left p-3 font-medium text-muted-foreground hidden md:table-cell">Especialidade</th>
                  <th className="text-left p-3 font-medium text-muted-foreground hidden lg:table-cell">Conselho</th>
                  <th className="text-left p-3 font-medium text-muted-foreground hidden lg:table-cell">Contato</th>
                  <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b last:border-0 hover:bg-muted/20 cursor-pointer">
                    <td className="p-3 font-medium">{u.name}</td>
                    <td className="p-3 text-muted-foreground">{CATEGORY_LABELS[u.category]}</td>
                    <td className="p-3 text-muted-foreground hidden md:table-cell">{u.specialty}</td>
                    <td className="p-3 text-muted-foreground hidden lg:table-cell">{u.council}</td>
                    <td className="p-3 text-muted-foreground hidden lg:table-cell">{u.email}</td>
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
        </CardContent>
      </Card>
    </div>
  );
}
