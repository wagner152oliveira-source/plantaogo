import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Stethoscope, CheckCircle2, Upload, User as UserIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { listActiveUnits } from "@/lib/units.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/solicitar-acesso")({
  component: RequestAccessPage,
});

const cpfRegex = /^\d{11}$|^\d{3}\.\d{3}\.\d{3}-\d{2}$/;

const schema = z
  .object({
    full_name: z.string().trim().min(2, "Nome obrigatório").max(200),
    email: z.string().trim().email("E-mail inválido").max(255),
    cpf: z.string().trim().regex(cpfRegex, "CPF inválido (11 dígitos)"),
    password: z.string().trim().min(6, "Senha deve ter pelo menos 6 caracteres").max(72),
    confirm_password: z.string().trim().min(6, "Confirme sua senha").max(72),
    unit_id: z.string().uuid("Selecione uma unidade"),
    category: z
      .enum(["medico", "enfermeiro", "tecnico_enfermagem", "fisioterapeuta", "outro"])
      .optional(),
    council: z.string().trim().max(50).optional().or(z.literal("")),
    phone: z.string().trim().max(30).optional().or(z.literal("")),
    reason: z.string().trim().max(1000).optional().or(z.literal("")),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "As senhas não conferem",
    path: ["confirm_password"],
  });

type Unit = { id: string; name: string };

function RequestAccessPage() {
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    confirm_password: "",
    cpf: "",
    unit_id: "",
    category: "" as string,
    council: "",
    phone: "",
    reason: "",
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const fetchUnits = useServerFn(listActiveUnits);

  const { data: units = [], isLoading: loadingUnits } = useQuery({
    queryKey: ["active-units"],
    queryFn: () => fetchUnits(),
  });

  function update<K extends keyof typeof form>(k: K, v: string) {
    setForm((s) => ({ ...s, [k]: v }));
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error("Selecione uma imagem");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      toast.error("Imagem deve ter no máximo 5MB");
      return;
    }
    setAvatarFile(f);
    setAvatarPreview(URL.createObjectURL(f));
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

    let avatar_url: string | null = null;
    if (avatarFile) {
      const ext = avatarFile.name.split(".").pop() ?? "jpg";
      const path = `requests/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, avatarFile, {
        contentType: avatarFile.type,
      });
      if (upErr) {
        setLoading(false);
        toast.error("Erro ao enviar foto: " + upErr.message);
        return;
      }
      avatar_url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    }

    const { data: signupData, error: signUpError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          full_name: parsed.data.full_name,
          cpf: parsed.data.cpf,
          category: parsed.data.category ?? null,
          council: parsed.data.council || null,
          phone: parsed.data.phone || null,
          avatar_url,
          status: "pendente",
        },
      },
    });
    if (signUpError || !signupData.user) {
      setLoading(false);
      toast.error("Erro ao criar usuário: " + (signUpError?.message ?? "tente novamente"));
      return;
    }

    if (signupData.session) {
      await supabase
        .from("profiles")
        .update({ status: "pendente" } as any)
        .eq("id", signupData.user.id);
      await supabase.auth.signOut();
    }

    const { error } = await supabase.from("access_requests").insert({
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      cpf: parsed.data.cpf,
      unit_id: parsed.data.unit_id,
      category: parsed.data.category ?? null,
      council: parsed.data.council || null,
      phone: parsed.data.phone || null,
      reason: parsed.data.reason || null,
      avatar_url,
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
              Sua solicitação está com status <strong>pendente</strong>. Um administrador irá
              analisar e liberará o acesso com a senha que você escolheu.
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
              {/* Avatar uploader */}
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 rounded-full bg-muted overflow-hidden flex items-center justify-center border">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Pré-visualização"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-8 w-8 text-muted-foreground" />
                  )}
                </div>
                <div className="space-y-1">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFile}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload className="h-4 w-4 mr-2" /> Foto de perfil
                  </Button>
                  <p className="text-xs text-muted-foreground">PNG ou JPG, até 5MB.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="full_name">Nome completo *</Label>
                  <Input
                    id="full_name"
                    value={form.full_name}
                    onChange={(e) => update("full_name", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => update("email", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Telefone</Label>
                  <Input
                    id="phone"
                    value={form.phone}
                    onChange={(e) => update("phone", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Senha *</Label>
                  <Input
                    id="password"
                    type="password"
                    value={form.password}
                    onChange={(e) => update("password", e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm_password">Confirmar senha *</Label>
                  <Input
                    id="confirm_password"
                    type="password"
                    value={form.confirm_password}
                    onChange={(e) => update("confirm_password", e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cpf">CPF *</Label>
                  <Input
                    id="cpf"
                    value={form.cpf}
                    onChange={(e) => update("cpf", e.target.value)}
                    placeholder="000.000.000-00"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unit_id">Unidade *</Label>
                  <Select
                    value={form.unit_id}
                    onValueChange={(v) => update("unit_id", v)}
                    disabled={loadingUnits}
                  >
                    <SelectTrigger id="unit_id">
                      <SelectValue
                        placeholder={
                          loadingUnits
                            ? "Carregando unidades..."
                            : units.length
                              ? "Selecione a unidade"
                              : "Nenhuma unidade cadastrada"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {units.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Categoria</Label>
                  <Select value={form.category} onValueChange={(v) => update("category", v)}>
                    <SelectTrigger id="category">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="medico">Médico(a)</SelectItem>
                      <SelectItem value="enfermeiro">Enfermeiro(a)</SelectItem>
                      <SelectItem value="tecnico_enfermagem">Téc. Enfermagem</SelectItem>
                      <SelectItem value="fisioterapeuta">Fisioterapeuta</SelectItem>
                      <SelectItem value="outro">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="council">Conselho (ex: COREN-CE - 123456)</Label>
                  <Input
                    id="council"
                    value={form.council}
                    onChange={(e) => update("council", e.target.value)}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="reason">Motivo / observações</Label>
                  <Textarea
                    id="reason"
                    value={form.reason}
                    onChange={(e) => update("reason", e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Enviando..." : "Enviar solicitação"}
              </Button>
              <p className="text-sm text-muted-foreground text-center">
                Já tem acesso?{" "}
                <Link to="/login" className="text-primary font-medium hover:underline">
                  Entrar
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
