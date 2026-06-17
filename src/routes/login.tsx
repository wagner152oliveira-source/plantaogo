import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { CheckCircle2, ShieldCheck, Stethoscope } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

const schema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  password: z.string().trim().min(6, "Mínimo de 6 caracteres"),
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    const credentials = parsed.data;
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword(credentials);
    setLoading(false);
    if (error) {
      toast.error(
        error.message === "Invalid login credentials" ? "Credenciais inválidas" : error.message,
      );
      return;
    }
    toast.success("Login realizado");
    navigate({ to: "/" });
  }

  return (
    <div className="app-surface min-h-screen grid place-items-center px-4 py-10">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-[2rem] border bg-card shadow-[0_32px_80px_-48px_var(--color-primary)] lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative hidden min-h-[640px] flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
          <div className="absolute inset-x-0 top-0 h-56 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.26),transparent_34rem)]" />
          <div className="relative z-10">
            <div className="inline-flex items-center gap-3 rounded-full bg-white/12 px-4 py-2 text-sm font-semibold backdrop-blur">
              <ShieldCheck className="h-4 w-4" />
              Gestão de escalas e plantões
            </div>
            <h1 className="mt-8 max-w-xl text-4xl font-bold leading-tight tracking-tight">
              Centralize plantões, trocas e aprovações em uma operação mais previsível.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-primary-foreground/78">
              Uma experiência clara para gestores e profissionais acompanharem a rotina da unidade
              sem depender de planilhas soltas.
            </p>
          </div>

          <div className="relative z-10 grid gap-3">
            {[
              "Escalas com leitura rápida por setor e profissional",
              "Trocas e repasses com registro oficial",
              "Auditoria e permissões por perfil de acesso",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-2xl bg-white/10 p-4 text-sm font-medium backdrop-blur"
              >
                <CheckCircle2 className="h-5 w-5 text-white" />
                {item}
              </div>
            ))}
          </div>
        </section>

        <div className="w-full p-6 sm:p-10 lg:p-12">
          <div className="mb-8 flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_18px_38px_-22px_var(--color-primary)]">
              <Stethoscope className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-xl font-bold text-foreground">PlantãoGo</span>
              <span className="text-sm font-medium text-muted-foreground">LW Saúde LTDA</span>
            </div>
          </div>

          <Card className="border-0 shadow-none">
            <CardHeader className="px-0">
              <CardTitle className="text-2xl">Entrar na plataforma</CardTitle>
              <p className="text-sm text-muted-foreground">
                Acesse seu painel para acompanhar escalas, trocas e solicitações.
              </p>
            </CardHeader>
            <CardContent className="px-0">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Entrando..." : "Entrar"}
                </Button>
              </form>
              <p className="text-sm text-muted-foreground text-center mt-4">
                Não tem acesso?{" "}
                <Link to="/solicitar-acesso" className="text-primary font-medium hover:underline">
                  Solicitar acesso
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
