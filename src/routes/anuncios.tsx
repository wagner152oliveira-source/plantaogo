import { createFileRoute, Link } from "@tanstack/react-router";
import { Megaphone, RadioTower, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/anuncios")({
  component: AdsManagerPage,
  head: () => ({ meta: [{ title: "Gerenciador de Anúncios - PlantãoGo" }] }),
});

const campaignIdeas = [
  {
    title: "Cobertura urgente de plantão",
    body: "Divulgue rapidamente plantões abertos para profissionais elegíveis da unidade.",
    tag: "Vagas",
  },
  {
    title: "Comunicado para equipe",
    body: "Publique um aviso oficial com confirmação de leitura e prioridade por unidade.",
    tag: "Avisos",
  },
  {
    title: "Campanha de rede profissional",
    body: "Direcione a equipe para manter cadastro, conselho e especialidade atualizados.",
    tag: "Rede",
  },
];

function AdsManagerPage() {
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[1.75rem] bg-primary p-6 text-primary-foreground sm:p-8">
        <Badge className="mb-4 rounded-full border-white/15 bg-white/12 text-primary-foreground">
          Gerenciador de anúncios
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight">Campanhas operacionais</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/78">
          Transforme avisos, vagas e ações da rede em campanhas internas para mobilizar a equipe.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {campaignIdeas.map((item) => (
          <Card key={item.title}>
            <CardContent className="flex h-full flex-col p-5">
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <RadioTower className="h-5 w-5" />
              </div>
              <Badge variant="secondary" className="mb-3 w-fit">
                {item.tag}
              </Badge>
              <h2 className="font-bold">{item.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{item.body}</p>
              <Button asChild className="mt-5">
                <Link
                  to={
                    item.tag === "Vagas"
                      ? "/vagas"
                      : item.tag === "Avisos"
                        ? "/avisos"
                        : "/rede-profissionais"
                  }
                >
                  <Send className="h-4 w-4" />
                  Abrir canal
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-info/12 p-3 text-info">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold">Publicação oficial com rastreabilidade</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Use Avisos para publicar campanhas reais com prioridade, unidade e confirmação de
                leitura.
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link to="/avisos">Criar aviso</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
