import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { Stethoscope, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/solicitar-acesso")({
  component: RequestAccessPage,
});

const schema = z.object({
  full_name: z.string().trim().min(2, "Nome obrigatório").max(200),
  email: z.string().trim().email("E-mail inválido").max(255),
  cpf: z.string().trim().max(20).optional().or(z.literal("")),
  category: z.enum(["medico", "enfermeiro", "tecnico_enfermagem", "fisioterapeuta", "outro"]).optional(),
  specialty: z.string().trim().max(100).optional().or(z.literal("")),
  council: z.string().trim().max(50).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  reason: z.string().trim().max(1000).optional().or(z.literal("")),
});

function RequestAccessPage() {
  const [form, setForm] = useState({
    full_name: "", email: "", cpf: "", category: "" as string,
    specialty: "", council: "", phone: "", reason: "",
  });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  function update<K extends keyof typeof form>(k: K, v: string) {
    setForm((s) => ({ ...s, [k]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({
      ...form,
      category: form.category || undefined,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("access_requests").insert({
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      cpf: parsed.data.cpf || null,
      category: parsed.data.category ?? null,
      specialty: parsed.data.specialty || null,
      council: parsed.data.council || null,
      phone: parsed.data.phone || null,
      reason: parsed.data.reason || null,
      status: "pendente",
    });
    setLoading(false);
    if (error) {
      toast.error("Erro ao enviar solicitação: " + error.message);
      return;
    }
    toast.success("Solicitação enviada");
    setSent(true);
  }

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <CheckCircle2 className="h-14 w-14 text-success mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Solicitação enviada</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Sua solicitação está com status <strong>pendente</strong>. Um administrador irá analisar e você receberá acesso por e-mail.
            </p>
            <Button asChild className="w-full">
              <Link to="/login">Voltar ao login</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="flex items-center justify-center gap-2 mb-6">
          <Stethoscope className="h-8 w-8 text-primary" />
          <span className="text-2xl font-bold text-foreground">PlantãoGo</span>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Solicitar acesso</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="full_name">Nome completo *</Label>
                  <Input id="full_name" value={form.full_name} onChange={(e) => update("full_name", e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail *</Label>
                  <Input id="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Telefone</Label>
                  <Input id="phone" value={form.phone} onChange={(e) => update("phone", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cpf">CPF</Label>
                  <Input id="cpf" value={form.cpf} onChange={(e) => update("cpf", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Categoria</Label>
                  <Select value={form.category} onValueChange={(v) => update("category", v)}>
                    <SelectTrigger id="category"><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="medico">Médico(a)</SelectItem>
                      <SelectItem value="enfermeiro">Enfermeiro(a)</SelectItem>
                      <SelectItem value="tecnico_enfermagem">Téc. Enfermagem</SelectItem>
                      <SelectItem value="fisioterapeuta">Fisioterapeuta</SelectItem>
                      <SelectItem value="outro">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="specialty">Especialidade</Label>
                  <Input id="specialty" value={form.specialty} onChange={(e) => update("specialty", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="council">Conselho (ex: CRM-SP 12345)</Label>
                  <Input id="council" value={form.council} onChange={(e) => update("council", e.target.value)} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="reason">Motivo / observações</Label>
                  <Textarea id="reason" value={form.reason} onChange={(e) => update("reason", e.target.value)} rows={3} />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Enviando..." : "Enviar solicitação"}
              </Button>
              <p className="text-sm text-muted-foreground text-center">
                Já tem acesso?{" "}
                <Link to="/login" className="text-primary font-medium hover:underline">Entrar</Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
