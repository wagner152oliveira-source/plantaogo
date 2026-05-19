import { createFileRoute } from "@tanstack/react-router";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  Eye,
  FileText,
  Lock,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Syringe,
  Tags,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { MEDICATION_GUIDES, WEIGHT_DOSE_MEDICATIONS } from "@/lib/clinical-medication-tools";
import { STARTER_PROTOCOL_CATEGORIES, STARTER_PROTOCOLS } from "@/lib/clinical-protocol-starters";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/prescricoes-protocolos")({
  component: ProtocolsPage,
  head: () => ({ meta: [{ title: "Prescrições e Protocolos — PlantãoGo" }] }),
});

export type ProtocolStatus = "rascunho" | "em_revisao" | "publicado" | "inativo";

type Category = {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
};

type Unit = {
  id: string;
  name: string;
};

type Protocol = {
  id: string;
  category_id: string;
  unit_id: string | null;
  title: string;
  clinical_situation: string;
  indication: string;
  quick_summary: string;
  suggested_prescription: string;
  dose: string;
  administration_route: string;
  frequency: string;
  duration: string;
  adjustments: string;
  contraindications: string;
  safety_alerts: string;
  observations: string;
  references_text: string;
  cid_codes: string[];
  tags: string[];
  medication_terms: string[];
  is_premium: boolean;
  status: ProtocolStatus;
  last_reviewed_at: string | null;
  reviewed_by_name: string;
  access_count: number;
  change_reason: string;
  created_by: string | null;
  updated_by: string | null;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: Pick<Category, "id" | "name" | "slug"> | null;
};

type ProtocolVersion = {
  id: string;
  protocol_id: string;
  version_number: number;
  change_reason: string;
  created_by: string | null;
  created_at: string;
};

type ProtocolForm = {
  category_id: string;
  unit_id: string;
  title: string;
  clinical_situation: string;
  indication: string;
  quick_summary: string;
  suggested_prescription: string;
  dose: string;
  administration_route: string;
  frequency: string;
  duration: string;
  adjustments: string;
  contraindications: string;
  safety_alerts: string;
  observations: string;
  references_text: string;
  cid_codes: string;
  tags: string;
  medication_terms: string;
  is_premium: boolean;
  status: ProtocolStatus;
  last_reviewed_at: string;
  reviewed_by_name: string;
  change_reason: string;
};

const STATUS_LABELS: Record<ProtocolStatus, string> = {
  rascunho: "Rascunho",
  em_revisao: "Em revisão",
  publicado: "Publicado",
  inativo: "Inativo",
};

const COLLAPSIBLE_SECTION_KEYS = [
  "clinical-warning",
  "medications",
  "calculations",
  "filters",
  "most-accessed",
  "contents",
  "details",
] as const;

type CollapsibleSectionKey = (typeof COLLAPSIBLE_SECTION_KEYS)[number];

const EXPANDED_SECTIONS = COLLAPSIBLE_SECTION_KEYS.reduce(
  (acc, key) => ({ ...acc, [key]: true }),
  {} as Record<CollapsibleSectionKey, boolean>,
);

const EMPTY_FORM: ProtocolForm = {
  category_id: "",
  unit_id: "",
  title: "",
  clinical_situation: "",
  indication: "",
  quick_summary: "",
  suggested_prescription: "",
  dose: "",
  administration_route: "",
  frequency: "",
  duration: "",
  adjustments: "",
  contraindications: "",
  safety_alerts: "",
  observations: "",
  references_text: "",
  cid_codes: "",
  tags: "",
  medication_terms: "",
  is_premium: false,
  status: "rascunho",
  last_reviewed_at: "",
  reviewed_by_name: "",
  change_reason: "",
};

function splitList(value: string) {
  return value
    .split(/[,\n;]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinList(value?: string[] | null) {
  return (value ?? []).join(", ");
}

function statusVariant(status: ProtocolStatus) {
  if (status === "publicado") return "success";
  if (status === "em_revisao") return "warning";
  if (status === "inativo") return "secondary";
  return "outline";
}

function formatDate(value?: string | null) {
  if (!value) return "Sem revisão";
  return value.split("T")[0].split("-").reverse().join("/");
}

function matchesQuery(protocol: Protocol, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    protocol.title,
    protocol.clinical_situation,
    protocol.indication,
    protocol.quick_summary,
    protocol.suggested_prescription,
    protocol.dose,
    protocol.category?.name,
    ...(protocol.tags ?? []),
    ...(protocol.cid_codes ?? []),
    ...(protocol.medication_terms ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

function canOpenPremium(protocol: Protocol, hasPremium: boolean, canManage: boolean) {
  return !protocol.is_premium || hasPremium || canManage;
}

function buildStarterCategories(): Category[] {
  return STARTER_PROTOCOL_CATEGORIES.map((category, index) => ({
    id: `starter-category-${category.slug}`,
    slug: category.slug,
    name: category.name,
    sort_order: index + 1,
  }));
}

function buildStarterProtocols(categories: Category[]): Protocol[] {
  return STARTER_PROTOCOLS.map((starter, index) => {
    const category =
      categories.find((item) => item.slug === starter.categorySlug) ??
      buildStarterCategories().find((item) => item.slug === starter.categorySlug)!;

    return {
      id: starter.id,
      category_id: category.id,
      unit_id: null,
      title: starter.title,
      clinical_situation: starter.clinical_situation,
      indication: starter.indication,
      quick_summary: starter.quick_summary,
      suggested_prescription: starter.suggested_prescription,
      dose: starter.dose,
      administration_route: starter.administration_route,
      frequency: starter.frequency,
      duration: starter.duration,
      adjustments: starter.adjustments,
      contraindications: starter.contraindications,
      safety_alerts: starter.safety_alerts,
      observations: starter.observations,
      references_text: starter.references_text,
      cid_codes: starter.cid_codes,
      tags: starter.tags,
      medication_terms: starter.medication_terms,
      is_premium: false,
      status: starter.status,
      last_reviewed_at: "2026-05-18",
      reviewed_by_name: "LW Saúde LTDA - revisão institucional",
      access_count: Math.max(0, STARTER_PROTOCOLS.length - index),
      change_reason: "Conteúdo inicial autoral exibido até a migration do Supabase ser aplicada",
      created_by: null,
      updated_by: null,
      published_by: null,
      published_at: "2026-05-18T00:00:00.000Z",
      created_at: "2026-05-18T00:00:00.000Z",
      updated_at: "2026-05-18T00:00:00.000Z",
      category: {
        id: category.id,
        name: category.name,
        slug: category.slug,
      },
    };
  });
}

function numericValue(value: string) {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCalc(value: number, suffix = "") {
  if (!Number.isFinite(value) || value <= 0) return "Preencha os campos";
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}${suffix}`;
}

function ProtocolsPage() {
  const { roles, user } = useAuth();
  const isAdmin = roles.includes("admin");
  const isManager = roles.includes("gestor");
  const canManage = isAdmin || isManager;
  const canPublish = isAdmin;

  const [categories, setCategories] = useState<Category[]>([]);
  const [protocols, setProtocols] = useState<Protocol[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [versions, setVersions] = useState<ProtocolVersion[]>([]);
  const [hasPremium, setHasPremium] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<ProtocolStatus | "all">("all");
  const [accessFilter, setAccessFilter] = useState<"all" | "free" | "premium">("all");
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [quickMode, setQuickMode] = useState(false);
  const [openSections, setOpenSections] =
    useState<Record<CollapsibleSectionKey, boolean>>(EXPANDED_SECTIONS);
  const [medicationFilter, setMedicationFilter] = useState("all");
  const [calc, setCalc] = useState({
    medicationKey: "",
    weight: "",
    doseMgKg: "",
    maxDose: "",
    infusionDose: "",
    concentration: "",
    volume: "",
    minutes: "",
    dropFactor: "20",
    age: "",
    creatinine: "",
    sex: "female",
    sodium: "",
    chloride: "",
    bicarbonate: "",
    glucose: "",
  });

  const [selected, setSelected] = useState<Protocol | null>(null);
  const [editing, setEditing] = useState<Protocol | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProtocolForm>(EMPTY_FORM);
  const selectedId = selected?.id;
  const selectedStatus = selected?.status;

  const load = async () => {
    setLoading(true);
    try {
      const [{ data: categoryRows }, { data: protocolRows }, { data: unitRows }] =
        await Promise.all([
          supabase
            .from("clinical_protocol_categories" as any)
            .select("id, slug, name, sort_order")
            .order("sort_order", { ascending: true }),
          supabase
            .from("clinical_protocols" as any)
            .select("*, category:clinical_protocol_categories(id, name, slug)")
            .order("updated_at", { ascending: false }),
          supabase.from("units").select("id, name").eq("active", true).order("name"),
        ]);

      const loadedCategories = (categoryRows as Category[] | null) ?? [];
      const visibleCategories =
        loadedCategories.length > 0 ? loadedCategories : buildStarterCategories();
      const loadedProtocols = (protocolRows as Protocol[] | null) ?? [];

      setCategories(visibleCategories);
      setProtocols(
        loadedProtocols.length > 0 ? loadedProtocols : buildStarterProtocols(visibleCategories),
      );
      setUnits((unitRows as Unit[] | null) ?? []);

      if (user) {
        const [{ data: favoriteRows }, { data: premium }] = await Promise.all([
          supabase
            .from("clinical_protocol_favorites" as any)
            .select("protocol_id")
            .eq("user_id", user.id),
          supabase.rpc("user_has_premium_access" as any, { _user_id: user.id }),
        ]);
        setFavorites(new Set(((favoriteRows as any[]) ?? []).map((row) => row.protocol_id)));
        setHasPremium(Boolean(premium) || isAdmin);
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isAdmin]);

  useEffect(() => {
    if (!selectedId) {
      setVersions([]);
      return;
    }
    supabase
      .from("clinical_protocol_versions" as any)
      .select("id, protocol_id, version_number, change_reason, created_by, created_at")
      .eq("protocol_id", selectedId)
      .order("version_number", { ascending: false })
      .limit(8)
      .then(({ data }) => setVersions((data as ProtocolVersion[] | null) ?? []));

    if (selectedStatus === "publicado") {
      supabase.rpc("increment_protocol_access" as any, { _protocol_id: selectedId });
    }
  }, [selectedId, selectedStatus]);

  const filtered = useMemo(
    () =>
      protocols.filter((protocol) => {
        if (!matchesQuery(protocol, query)) return false;
        if (categoryFilter !== "all" && protocol.category_id !== categoryFilter) return false;
        if (statusFilter !== "all" && protocol.status !== statusFilter) return false;
        if (accessFilter === "free" && protocol.is_premium) return false;
        if (accessFilter === "premium" && !protocol.is_premium) return false;
        if (favoriteOnly && !favorites.has(protocol.id)) return false;
        return true;
      }),
    [protocols, query, categoryFilter, statusFilter, accessFilter, favoriteOnly, favorites],
  );

  const selectedProtocol = selected
    ? (protocols.find((protocol) => protocol.id === selected.id) ?? selected)
    : null;
  const mostAccessed = useMemo(
    () =>
      protocols
        .filter((protocol) => protocol.status === "publicado")
        .slice()
        .sort((a, b) => b.access_count - a.access_count)
        .slice(0, 5),
    [protocols],
  );
  const medicationCategories = useMemo(
    () => Array.from(new Set(MEDICATION_GUIDES.map((medication) => medication.category))),
    [],
  );
  const visibleMedications = useMemo(
    () =>
      MEDICATION_GUIDES.filter(
        (medication) => medicationFilter === "all" || medication.category === medicationFilter,
      ),
    [medicationFilter],
  );
  const selectedDoseMedication = useMemo(
    () =>
      WEIGHT_DOSE_MEDICATIONS.find((medication) => medication.key === calc.medicationKey) ?? null,
    [calc.medicationKey],
  );
  const weight = numericValue(calc.weight);
  const doseMgKg = numericValue(calc.doseMgKg);
  const maxDose = numericValue(calc.maxDose);
  const totalDose = doseMgKg * weight;
  const cappedDose = maxDose > 0 ? Math.min(totalDose, maxDose) : totalDose;
  const infusionRate =
    numericValue(calc.concentration) > 0
      ? (numericValue(calc.infusionDose) * weight * 60) / numericValue(calc.concentration)
      : 0;
  const dropsPerMinute =
    numericValue(calc.minutes) > 0
      ? (numericValue(calc.volume) * numericValue(calc.dropFactor)) / numericValue(calc.minutes)
      : 0;
  const maintenanceFluid =
    weight <= 0
      ? 0
      : weight <= 10
        ? weight * 100
        : weight <= 20
          ? 1000 + (weight - 10) * 50
          : 1500 + (weight - 20) * 20;
  const creatinineClearance =
    numericValue(calc.creatinine) > 0
      ? (((140 - numericValue(calc.age)) * weight) / (72 * numericValue(calc.creatinine))) *
        (calc.sex === "female" ? 0.85 : 1)
      : 0;
  const anionGap =
    numericValue(calc.sodium) - (numericValue(calc.chloride) + numericValue(calc.bicarbonate));
  const correctedSodium =
    numericValue(calc.sodium) + 1.6 * ((numericValue(calc.glucose) - 100) / 100);

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categoryFilter !== "all" ? categoryFilter : (categories[0]?.id ?? ""),
      unit_id: isManager && !isAdmin && units.length === 1 ? units[0].id : "",
    });
    setFormOpen(true);
  }

  function openEdit(protocol: Protocol) {
    setEditing(protocol);
    setForm({
      category_id: protocol.category_id,
      unit_id: protocol.unit_id ?? "",
      title: protocol.title,
      clinical_situation: protocol.clinical_situation,
      indication: protocol.indication,
      quick_summary: protocol.quick_summary,
      suggested_prescription: protocol.suggested_prescription,
      dose: protocol.dose,
      administration_route: protocol.administration_route,
      frequency: protocol.frequency,
      duration: protocol.duration,
      adjustments: protocol.adjustments,
      contraindications: protocol.contraindications,
      safety_alerts: protocol.safety_alerts,
      observations: protocol.observations,
      references_text: protocol.references_text,
      cid_codes: joinList(protocol.cid_codes),
      tags: joinList(protocol.tags),
      medication_terms: joinList(protocol.medication_terms),
      is_premium: protocol.is_premium,
      status: protocol.status,
      last_reviewed_at: protocol.last_reviewed_at ?? "",
      reviewed_by_name: protocol.reviewed_by_name,
      change_reason: "",
    });
    setFormOpen(true);
  }

  async function saveProtocol() {
    if (!user) return toast.error("Sessão expirada. Faça login novamente.");
    if (!form.category_id) return toast.error("Selecione a categoria.");
    if (!form.title.trim()) return toast.error("Informe o título.");
    if (!form.clinical_situation.trim()) return toast.error("Informe a situação clínica.");
    if (isManager && !isAdmin && !form.unit_id) {
      return toast.error("Administrador de unidade deve vincular o conteúdo a uma unidade.");
    }
    if (editing && !form.change_reason.trim()) {
      return toast.error("Informe o motivo da alteração para auditoria.");
    }
    if (!canPublish && ["publicado", "inativo"].includes(form.status)) {
      return toast.error("Somente Super Administrador pode publicar ou inativar conteúdos.");
    }

    setSaving(true);
    try {
      const payload = {
        category_id: form.category_id,
        unit_id: form.unit_id || null,
        title: form.title.trim(),
        clinical_situation: form.clinical_situation.trim(),
        indication: form.indication.trim(),
        quick_summary: form.quick_summary.trim(),
        suggested_prescription: form.suggested_prescription.trim(),
        dose: form.dose.trim(),
        administration_route: form.administration_route.trim(),
        frequency: form.frequency.trim(),
        duration: form.duration.trim(),
        adjustments: form.adjustments.trim(),
        contraindications: form.contraindications.trim(),
        safety_alerts: form.safety_alerts.trim(),
        observations: form.observations.trim(),
        references_text: form.references_text.trim(),
        cid_codes: splitList(form.cid_codes),
        tags: splitList(form.tags),
        medication_terms: splitList(form.medication_terms),
        is_premium: form.is_premium,
        status: form.status,
        last_reviewed_at: form.last_reviewed_at || null,
        reviewed_by_name: form.reviewed_by_name.trim(),
        updated_by: user.id,
        change_reason: form.change_reason.trim() || "Criação inicial do conteúdo",
        ...(form.status === "publicado" && editing?.status !== "publicado"
          ? { published_by: user.id, published_at: new Date().toISOString() }
          : {}),
      };

      if (editing) {
        const { error } = await supabase
          .from("clinical_protocols" as any)
          .update(payload)
          .eq("id", editing.id);
        if (error) throw error;
        toast.success("Protocolo atualizado");
      } else {
        const { data, error } = await supabase
          .from("clinical_protocols" as any)
          .insert({ ...payload, created_by: user.id })
          .select("*, category:clinical_protocol_categories(id, name, slug)")
          .single();
        if (error) throw error;
        toast.success("Protocolo cadastrado");
        setSelected(data as unknown as Protocol);
      }

      setFormOpen(false);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleFavorite(protocol: Protocol) {
    if (!user) return toast.error("Faça login para usar favoritos.");
    const isFavorite = favorites.has(protocol.id);
    const next = new Set(favorites);
    try {
      if (isFavorite) {
        const { error } = await supabase
          .from("clinical_protocol_favorites" as any)
          .delete()
          .eq("user_id", user.id)
          .eq("protocol_id", protocol.id);
        if (error) throw error;
        next.delete(protocol.id);
      } else {
        const { error } = await supabase
          .from("clinical_protocol_favorites" as any)
          .insert({ user_id: user.id, protocol_id: protocol.id });
        if (error) throw error;
        next.add(protocol.id);
      }
      setFavorites(next);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const locked = selectedProtocol
    ? !canOpenPremium(selectedProtocol, hasPremium, canManage)
    : false;
  const allSectionsOpen = COLLAPSIBLE_SECTION_KEYS.every((key) => openSections[key]);

  function toggleSection(key: CollapsibleSectionKey, open: boolean) {
    setOpenSections((current) => ({ ...current, [key]: open }));
  }

  function setAllSections(open: boolean) {
    setOpenSections(
      COLLAPSIBLE_SECTION_KEYS.reduce(
        (acc, key) => ({ ...acc, [key]: open }),
        {} as Record<CollapsibleSectionKey, boolean>,
      ),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Prescrições e Protocolos</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Consulta interna de conteúdos clínicos autorais, revisáveis e auditáveis.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setAllSections(!allSectionsOpen)}>
            <ChevronDown
              className={cn("h-4 w-4 mr-2 transition-transform", allSectionsOpen && "rotate-180")}
            />
            {allSectionsOpen ? "Recolher todos" : "Expandir todos"}
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" />
            Imprimir/PDF
          </Button>
          {canManage && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Novo conteúdo
            </Button>
          )}
        </div>
      </div>

      <CollapsibleCard
        open={openSections["clinical-warning"]}
        onOpenChange={(open) => toggleSection("clinical-warning", open)}
        title="Aviso clínico"
        icon={<ShieldAlert className="h-5 w-5 shrink-0 text-warning" />}
        className="border-warning/40 bg-warning/10"
        contentClassName="px-4 pb-4 pt-0 text-sm"
      >
        <p>
          As prescrições e protocolos são ferramentas de apoio à decisão clínica e não substituem
          avaliação individual do paciente, julgamento profissional, protocolos locais e
          responsabilidade técnica do prescritor.
        </p>
      </CollapsibleCard>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <CollapsibleCard
          open={openSections.medications}
          onOpenChange={(open) => toggleSection("medications", open)}
          title="Medicações rápidas"
          icon={<Syringe className="h-4 w-4" />}
          actions={
            <Select value={medicationFilter} onValueChange={setMedicationFilter}>
              <SelectTrigger className="w-[190px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {medicationCategories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
          contentClassName="grid max-h-[620px] gap-3 overflow-y-auto pt-0 md:grid-cols-2 xl:grid-cols-1"
        >
          {visibleMedications.map((medication) => (
            <div key={medication.name} className="rounded-md border p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{medication.name}</div>
                  <div className="text-xs text-muted-foreground">{medication.category}</div>
                </div>
                <Badge variant="outline">{medication.route}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{medication.indication}</p>
              <div className="mt-3 grid gap-2 text-xs">
                <MiniField label="Adulto" value={medication.adultDose} />
                <MiniField label="Pediatria" value={medication.pediatricDose} />
                <MiniField label="Segurança" value={medication.safety} />
                <MiniField label="Referência" value={medication.reference} />
              </div>
            </div>
          ))}
        </CollapsibleCard>

        <CollapsibleCard
          open={openSections.calculations}
          onOpenChange={(open) => toggleSection("calculations", open)}
          title="Cálculos clínicos"
          icon={<Calculator className="h-4 w-4" />}
          contentClassName="space-y-4 pt-0"
        >
          <div className="space-y-2">
            <Label className="text-xs">Medicação por peso</Label>
            <Select
              value={calc.medicationKey || "manual"}
              onValueChange={(value) => {
                const medication = WEIGHT_DOSE_MEDICATIONS.find((item) => item.key === value);
                setCalc((current) => ({
                  ...current,
                  medicationKey: value === "manual" ? "" : value,
                  doseMgKg: medication ? String(medication.doseMgKg).replace(".", ",") : "",
                  maxDose: medication ? String(medication.maxDoseMg).replace(".", ",") : "",
                }));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma medicação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">Manual</SelectItem>
                {WEIGHT_DOSE_MEDICATIONS.map((medication) => (
                  <SelectItem key={medication.key} value={medication.key}>
                    {medication.name} - {medication.context}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedDoseMedication && (
            <div className="grid gap-2 rounded-md border bg-muted/20 p-3 text-xs md:grid-cols-2">
              <MiniField label="Via" value={selectedDoseMedication.route} />
              <MiniField label="Concentração" value={selectedDoseMedication.concentration} />
              <MiniField label="Frequência" value={selectedDoseMedication.frequency} />
              <MiniField label="Segurança" value={selectedDoseMedication.safety} />
              <MiniField label="Referência" value={selectedDoseMedication.reference} />
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-3">
            <CalcInput
              label="Peso (kg)"
              value={calc.weight}
              onChange={(value) => setCalc((current) => ({ ...current, weight: value }))}
            />
            <CalcInput
              label="Dose (mg/kg)"
              value={calc.doseMgKg}
              onChange={(value) => setCalc((current) => ({ ...current, doseMgKg: value }))}
            />
            <CalcInput
              label="Dose máxima (mg)"
              value={calc.maxDose}
              onChange={(value) => setCalc((current) => ({ ...current, maxDose: value }))}
            />
            <CalcResult
              label="Dose total"
              value={
                maxDose > 0 && totalDose > maxDose
                  ? `${formatCalc(cappedDose, " mg")} (limitada ao máximo)`
                  : formatCalc(cappedDose, " mg")
              }
            />
            <CalcResult
              label="Manutenção pediátrica"
              value={formatCalc(maintenanceFluid, " mL/dia")}
            />
            <CalcResult
              label="Manutenção por hora"
              value={formatCalc(maintenanceFluid / 24, " mL/h")}
            />
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <CalcInput
              label="mcg/kg/min"
              value={calc.infusionDose}
              onChange={(value) => setCalc((current) => ({ ...current, infusionDose: value }))}
            />
            <CalcInput
              label="Concentração (mcg/mL)"
              value={calc.concentration}
              onChange={(value) => setCalc((current) => ({ ...current, concentration: value }))}
            />
            <CalcResult label="Infusão" value={formatCalc(infusionRate, " mL/h")} />
            <CalcResult label="Fórmula" value="dose x peso x 60 / concentração" />
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <CalcInput
              label="Volume (mL)"
              value={calc.volume}
              onChange={(value) => setCalc((current) => ({ ...current, volume: value }))}
            />
            <CalcInput
              label="Tempo (min)"
              value={calc.minutes}
              onChange={(value) => setCalc((current) => ({ ...current, minutes: value }))}
            />
            <CalcInput
              label="Fator gotas"
              value={calc.dropFactor}
              onChange={(value) => setCalc((current) => ({ ...current, dropFactor: value }))}
            />
            <CalcResult label="Gotejamento" value={formatCalc(dropsPerMinute, " gotas/min")} />
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <CalcInput
              label="Idade"
              value={calc.age}
              onChange={(value) => setCalc((current) => ({ ...current, age: value }))}
            />
            <CalcInput
              label="Creatinina"
              value={calc.creatinine}
              onChange={(value) => setCalc((current) => ({ ...current, creatinine: value }))}
            />
            <Select
              value={calc.sex}
              onValueChange={(value) => setCalc((current) => ({ ...current, sex: value }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="female">Feminino</SelectItem>
                <SelectItem value="male">Masculino</SelectItem>
              </SelectContent>
            </Select>
            <CalcResult
              label="Cockcroft-Gault"
              value={formatCalc(creatinineClearance, " mL/min")}
            />
          </div>

          <div className="grid gap-3 md:grid-cols-5">
            <CalcInput
              label="Na"
              value={calc.sodium}
              onChange={(value) => setCalc((current) => ({ ...current, sodium: value }))}
            />
            <CalcInput
              label="Cl"
              value={calc.chloride}
              onChange={(value) => setCalc((current) => ({ ...current, chloride: value }))}
            />
            <CalcInput
              label="HCO3"
              value={calc.bicarbonate}
              onChange={(value) => setCalc((current) => ({ ...current, bicarbonate: value }))}
            />
            <CalcInput
              label="Glicose"
              value={calc.glucose}
              onChange={(value) => setCalc((current) => ({ ...current, glucose: value }))}
            />
            <div className="grid gap-2">
              <CalcResult label="Ânion gap" value={formatCalc(anionGap)} />
              <CalcResult label="Na corrigido" value={formatCalc(correctedSodium, " mEq/L")} />
            </div>
          </div>
        </CollapsibleCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <div className="space-y-4">
          <CollapsibleCard
            open={openSections.filters}
            onOpenChange={(open) => toggleSection("filters", open)}
            title="Filtros e busca"
            icon={<Search className="h-4 w-4" />}
            contentClassName="space-y-3 pt-0"
          >
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Condição, medicamento, CID ou palavra-chave"
                className="pl-9"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={accessFilter} onValueChange={(value) => setAccessFilter(value as any)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos acessos</SelectItem>
                  <SelectItem value="free">Gratuitos</SelectItem>
                  <SelectItem value="premium">Premium</SelectItem>
                </SelectContent>
              </Select>
              {canManage && (
                <Select
                  value={statusFilter}
                  onValueChange={(value) => setStatusFilter(value as ProtocolStatus | "all")}
                >
                  <SelectTrigger className="col-span-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os status</SelectItem>
                    {Object.entries(STATUS_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={favoriteOnly}
                onCheckedChange={(checked) => setFavoriteOnly(!!checked)}
              />
              Ver apenas favoritos
            </label>
          </CollapsibleCard>

          <div className="grid grid-cols-3 gap-2">
            <Stat
              label="Publicados"
              value={protocols.filter((p) => p.status === "publicado").length}
            />
            <Stat label="Favoritos" value={favorites.size} />
            <Stat label="Premium" value={protocols.filter((p) => p.is_premium).length} />
          </div>

          <CollapsibleCard
            open={openSections["most-accessed"]}
            onOpenChange={(open) => toggleSection("most-accessed", open)}
            title="Mais acessados"
            icon={<Eye className="h-4 w-4" />}
            titleClassName="text-sm"
            contentClassName="space-y-2 pt-0"
          >
            {mostAccessed.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sem acessos registrados.</p>
            ) : (
              mostAccessed.map((protocol) => (
                <button
                  key={protocol.id}
                  className="block w-full text-left text-xs rounded border p-2 hover:bg-muted/50"
                  onClick={() => setSelected(protocol)}
                >
                  <span className="font-medium line-clamp-1">{protocol.title}</span>
                  <span className="text-muted-foreground">{protocol.access_count} acesso(s)</span>
                </button>
              ))
            )}
          </CollapsibleCard>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <CollapsibleCard
            open={openSections.contents}
            onOpenChange={(open) => toggleSection("contents", open)}
            title="Conteúdos"
            icon={<BookOpen className="h-4 w-4" />}
            actions={<Badge variant="secondary">{filtered.length}</Badge>}
            contentClassName="space-y-2 max-h-[720px] overflow-y-auto pt-0"
          >
            {loading ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Carregando...</p>
            ) : filtered.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm">Nenhum conteúdo encontrado.</p>
              </div>
            ) : (
              filtered.map((protocol) => {
                const protocolLocked = !canOpenPremium(protocol, hasPremium, canManage);
                const active = selectedProtocol?.id === protocol.id;
                return (
                  <button
                    key={protocol.id}
                    onClick={() => setSelected(protocol)}
                    className={cn(
                      "w-full rounded-md border p-3 text-left transition-colors hover:bg-muted/40",
                      active && "border-primary bg-primary/5",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium line-clamp-2">{protocol.title}</div>
                        <div className="text-xs text-muted-foreground line-clamp-1">
                          {protocol.category?.name ?? "Sem categoria"}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {protocol.is_premium && (
                          <Badge variant={protocolLocked ? "secondary" : "default"}>
                            <Lock className="h-3 w-3 mr-1" />
                            Premium
                          </Badge>
                        )}
                        {favorites.has(protocol.id) && (
                          <Star className="h-4 w-4 fill-warning text-warning" />
                        )}
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Badge variant={statusVariant(protocol.status) as any}>
                        {STATUS_LABELS[protocol.status]}
                      </Badge>
                      {(protocol.cid_codes ?? []).slice(0, 2).map((cid) => (
                        <Badge key={cid} variant="outline">
                          {cid}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
                      {protocol.quick_summary || protocol.clinical_situation || "Sem resumo."}
                    </p>
                  </button>
                );
              })
            )}
          </CollapsibleCard>

          <CollapsibleCard
            open={openSections.details}
            onOpenChange={(open) => toggleSection("details", open)}
            title={selectedProtocol?.title ?? "Detalhes do protocolo"}
            icon={<FileText className="h-4 w-4" />}
            className="min-h-[560px]"
            contentClassName="pt-0"
          >
            {selectedProtocol ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge variant={statusVariant(selectedProtocol.status) as any}>
                          {STATUS_LABELS[selectedProtocol.status]}
                        </Badge>
                        <Badge variant="outline">{selectedProtocol.category?.name}</Badge>
                        {selectedProtocol.is_premium && (
                          <Badge variant={locked ? "secondary" : "default"}>
                            <Lock className="h-3 w-3 mr-1" />
                            Premium
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => toggleFavorite(selectedProtocol)}
                        title="Favoritar"
                      >
                        <Star
                          className={cn(
                            "h-4 w-4",
                            favorites.has(selectedProtocol.id) && "fill-warning text-warning",
                          )}
                        />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setQuickMode((value) => !value)}
                        title="Modo leitura rápida"
                      >
                        <Sparkles className="h-4 w-4" />
                      </Button>
                      {canManage && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEdit(selectedProtocol)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-4 pt-4">
                  {locked ? (
                    <div className="rounded-md border border-primary/30 bg-primary/5 p-6 text-center">
                      <Lock className="h-8 w-8 mx-auto mb-3 text-primary" />
                      <div className="font-semibold">Conteúdo disponível no plano premium</div>
                      <p className="text-sm text-muted-foreground mt-1">
                        Este protocolo está preparado para monetização futura por plano de acesso.
                      </p>
                    </div>
                  ) : (
                    <>
                      <InfoBlock
                        icon={<FileText className="h-4 w-4" />}
                        title="Resumo rápido"
                        value={
                          selectedProtocol.quick_summary || selectedProtocol.clinical_situation
                        }
                      />
                      <InfoBlock
                        icon={<ClipboardList className="h-4 w-4" />}
                        title="Prescrição sugerida"
                        value={selectedProtocol.suggested_prescription}
                        emphasized
                      />
                      {!quickMode && (
                        <div className="grid sm:grid-cols-2 gap-3">
                          <MiniField label="Indicação" value={selectedProtocol.indication} />
                          <MiniField label="Dose" value={selectedProtocol.dose} />
                          <MiniField label="Via" value={selectedProtocol.administration_route} />
                          <MiniField label="Frequência" value={selectedProtocol.frequency} />
                          <MiniField label="Duração" value={selectedProtocol.duration} />
                          <MiniField label="Ajustes" value={selectedProtocol.adjustments} />
                        </div>
                      )}
                      {selectedProtocol.safety_alerts && (
                        <InfoBlock
                          icon={<AlertTriangle className="h-4 w-4" />}
                          title="Alertas de segurança"
                          value={selectedProtocol.safety_alerts}
                          tone="warning"
                        />
                      )}
                      {!quickMode && (
                        <>
                          <InfoBlock
                            title="Contraindicações"
                            value={selectedProtocol.contraindications}
                          />
                          <InfoBlock title="Observações" value={selectedProtocol.observations} />
                          <InfoBlock title="Referências" value={selectedProtocol.references_text} />
                          <div className="flex flex-wrap gap-2">
                            {(selectedProtocol.tags ?? []).map((tag) => (
                              <Badge key={tag} variant="secondary">
                                <Tags className="h-3 w-3 mr-1" />
                                {tag}
                              </Badge>
                            ))}
                            {(selectedProtocol.cid_codes ?? []).map((cid) => (
                              <Badge key={cid} variant="outline">
                                CID {cid}
                              </Badge>
                            ))}
                          </div>
                        </>
                      )}
                      <div className="grid sm:grid-cols-2 gap-3 border-t pt-4 text-sm">
                        <MiniField
                          label="Última revisão"
                          value={formatDate(selectedProtocol.last_reviewed_at)}
                        />
                        <MiniField
                          label="Responsável técnico"
                          value={selectedProtocol.reviewed_by_name || "Não informado"}
                        />
                        <MiniField
                          label="Última atualização"
                          value={formatDate(selectedProtocol.updated_at)}
                        />
                        <MiniField
                          label="Acessos"
                          value={`${selectedProtocol.access_count ?? 0}`}
                        />
                      </div>
                    </>
                  )}

                  {canManage && (
                    <div className="border-t pt-4">
                      <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
                        <CalendarClock className="h-4 w-4" />
                        Histórico de versões
                      </h3>
                      {versions.length === 0 ? (
                        <p className="text-xs text-muted-foreground">Sem versões registradas.</p>
                      ) : (
                        <div className="space-y-2">
                          {versions.map((version) => (
                            <div key={version.id} className="rounded border p-2 text-xs">
                              <div className="font-medium">Versão {version.version_number}</div>
                              <div className="text-muted-foreground">
                                {formatDate(version.created_at)} · {version.change_reason}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="min-h-[560px] flex items-center justify-center text-center text-muted-foreground">
                <div>
                  <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">Selecione um protocolo para consultar.</p>
                </div>
              </div>
            )}
          </CollapsibleCard>
        </div>
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar protocolo" : "Novo protocolo"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <Label>Título *</Label>
                <Input
                  className="mt-1"
                  value={form.title}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, title: event.target.value }))
                  }
                />
              </div>
              <div>
                <Label>Categoria *</Label>
                <Select
                  value={form.category_id}
                  onValueChange={(value) => setForm((state) => ({ ...state, category_id: value }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) =>
                    setForm((state) => ({ ...state, status: value as ProtocolStatus }))
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(canPublish
                      ? Object.entries(STATUS_LABELS)
                      : Object.entries(STATUS_LABELS).filter(([value]) =>
                          ["rascunho", "em_revisao"].includes(value),
                        )
                    ).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Unidade</Label>
                <Select
                  value={form.unit_id || "global"}
                  onValueChange={(value) =>
                    setForm((state) => ({ ...state, unit_id: value === "global" ? "" : value }))
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {isAdmin && <SelectItem value="global">Global / institucional</SelectItem>}
                    {units.map((unit) => (
                      <SelectItem key={unit.id} value={unit.id}>
                        {unit.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-end gap-2 pb-2 text-sm">
                <Checkbox
                  checked={form.is_premium}
                  onCheckedChange={(checked) =>
                    setForm((state) => ({ ...state, is_premium: Boolean(checked) }))
                  }
                />
                Conteúdo premium
              </label>
            </div>

            <FormTextarea
              label="Situação clínica *"
              value={form.clinical_situation}
              onChange={(value) => setForm((state) => ({ ...state, clinical_situation: value }))}
            />
            <FormTextarea
              label="Resumo rápido"
              value={form.quick_summary}
              onChange={(value) => setForm((state) => ({ ...state, quick_summary: value }))}
            />
            <FormTextarea
              label="Indicação"
              value={form.indication}
              onChange={(value) => setForm((state) => ({ ...state, indication: value }))}
            />
            <FormTextarea
              label="Prescrição sugerida"
              value={form.suggested_prescription}
              onChange={(value) =>
                setForm((state) => ({ ...state, suggested_prescription: value }))
              }
              rows={4}
            />

            <div className="grid md:grid-cols-4 gap-3">
              <SmallInput label="Dose" value={form.dose} field="dose" setForm={setForm} />
              <SmallInput
                label="Via de administração"
                value={form.administration_route}
                field="administration_route"
                setForm={setForm}
              />
              <SmallInput
                label="Frequência"
                value={form.frequency}
                field="frequency"
                setForm={setForm}
              />
              <SmallInput
                label="Duração"
                value={form.duration}
                field="duration"
                setForm={setForm}
              />
            </div>

            <FormTextarea
              label="Ajustes por peso, idade ou função renal"
              value={form.adjustments}
              onChange={(value) => setForm((state) => ({ ...state, adjustments: value }))}
            />
            <FormTextarea
              label="Contraindicações"
              value={form.contraindications}
              onChange={(value) => setForm((state) => ({ ...state, contraindications: value }))}
            />
            <FormTextarea
              label="Alertas de segurança"
              value={form.safety_alerts}
              onChange={(value) => setForm((state) => ({ ...state, safety_alerts: value }))}
            />
            <FormTextarea
              label="Observações"
              value={form.observations}
              onChange={(value) => setForm((state) => ({ ...state, observations: value }))}
            />
            <FormTextarea
              label="Referência bibliográfica"
              value={form.references_text}
              onChange={(value) => setForm((state) => ({ ...state, references_text: value }))}
            />

            <div className="grid md:grid-cols-3 gap-3">
              <SmallInput label="CID" value={form.cid_codes} field="cid_codes" setForm={setForm} />
              <SmallInput label="Tags" value={form.tags} field="tags" setForm={setForm} />
              <SmallInput
                label="Medicamentos / termos"
                value={form.medication_terms}
                field="medication_terms"
                setForm={setForm}
              />
              <div>
                <Label>Data da última revisão</Label>
                <Input
                  type="date"
                  className="mt-1"
                  value={form.last_reviewed_at}
                  onChange={(event) =>
                    setForm((state) => ({ ...state, last_reviewed_at: event.target.value }))
                  }
                />
              </div>
              <SmallInput
                label="Responsável técnico pela revisão"
                value={form.reviewed_by_name}
                field="reviewed_by_name"
                setForm={setForm}
              />
              <SmallInput
                label="Motivo da alteração"
                value={form.change_reason}
                field="change_reason"
                setForm={setForm}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
            <Button onClick={saveProtocol} disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="p-3">
        <div className="text-lg font-semibold">{value}</div>
        <div className="text-[11px] text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  );
}

function CollapsibleCard({
  open,
  onOpenChange,
  title,
  icon,
  actions,
  children,
  className,
  contentClassName,
  headerClassName,
  titleClassName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  headerClassName?: string;
  titleClassName?: string;
}) {
  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <Card className={className}>
        <CardHeader className={cn("pb-3", headerClassName)}>
          <div className="flex items-center justify-between gap-3">
            <CollapsibleTrigger asChild>
              <button className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <ChevronDown
                  className={cn("h-4 w-4 shrink-0 transition-transform", !open && "-rotate-90")}
                />
                {icon}
                <CardTitle className={cn("truncate text-base", titleClassName)}>{title}</CardTitle>
              </button>
            </CollapsibleTrigger>
            {actions}
          </div>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className={contentClassName}>{children}</CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

function InfoBlock({
  icon,
  title,
  value,
  emphasized,
  tone,
}: {
  icon?: ReactNode;
  title: string;
  value?: string | null;
  emphasized?: boolean;
  tone?: "warning";
}) {
  if (!value) return null;
  return (
    <div
      className={cn(
        "rounded-md border p-3",
        emphasized && "bg-primary/5 border-primary/30",
        tone === "warning" && "bg-warning/10 border-warning/40",
      )}
    >
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        {icon}
        {title}
      </div>
      <p className="whitespace-pre-wrap text-sm leading-relaxed">{value}</p>
    </div>
  );
}

function MiniField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded border bg-muted/20 p-2">
      <div className="text-[11px] uppercase text-muted-foreground">{label}</div>
      <div className="text-sm whitespace-pre-wrap">{value || "Não informado"}</div>
    </div>
  );
}

function CalcInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        className="mt-1 h-9"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function CalcResult({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border bg-muted/20 p-2">
      <div className="text-[11px] uppercase text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold">{value}</div>
    </div>
  );
}

function FormTextarea({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <Textarea
        className="mt-1"
        value={value}
        rows={rows}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function SmallInput({
  label,
  value,
  field,
  setForm,
}: {
  label: string;
  value: string;
  field: keyof ProtocolForm;
  setForm: Dispatch<SetStateAction<ProtocolForm>>;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <Input
        className="mt-1"
        value={value}
        onChange={(event) => setForm((state) => ({ ...state, [field]: event.target.value }))}
      />
    </div>
  );
}
