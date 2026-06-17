import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarDays,
  ArrowLeftRight,
  Users,
  Building2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Stethoscope,
  Upload,
  Plus,
  Eye,
  BarChart3,
  Megaphone,
  ScanFace,
  BriefcaseBusiness,
  RadioTower,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/hooks/use-auth";

type Leaf = { label: string; to: string; icon: any; roles: AppRole[] | null };
type Group = { label: string; icon: any; roles: AppRole[] | null; children: Leaf[] };
type Item = Leaf | Group;

const isGroup = (i: Item): i is Group => "children" in i;

const baseItems: Item[] = [
  { label: "Painel", to: "/", icon: LayoutDashboard, roles: null },
  {
    label: "Escalas",
    icon: CalendarDays,
    roles: null,
    children: [
      { label: "Visualizar", to: "/escala", icon: Eye, roles: null },
      { label: "Importar", to: "/escala/importar", icon: Upload, roles: ["admin", "gestor"] },
      { label: "Cadastrar Manual", to: "/escala/manual", icon: Plus, roles: ["admin", "gestor"] },
    ],
  },
  { label: "Presença", to: "/presenca", icon: ScanFace, roles: null },
  { label: "Trocas", to: "/trocas", icon: ArrowLeftRight, roles: null },
  { label: "Relatórios", to: "/relatorios", icon: BarChart3, roles: ["admin", "gestor"] },
  { label: "Rede Profissional", to: "/rede-profissionais", icon: Users, roles: null },
  { label: "Vagas", to: "/vagas", icon: BriefcaseBusiness, roles: null },
  { label: "Anúncios", to: "/anuncios", icon: RadioTower, roles: ["admin", "gestor"] },
  { label: "Avisos", to: "/avisos", icon: Megaphone, roles: null },
  { label: "Multiunidades", to: "/unidades", icon: Building2, roles: ["admin"] },
];

function visible(item: Item, roles: AppRole[]): boolean {
  if (!item.roles) return true;
  return item.roles.some((r) => roles.includes(r));
}

interface AppSidebarProps {
  roles: AppRole[];
  /** "desktop" renders the full aside with collapse; "drawer" renders only the inner nav for mobile sheets. */
  mode?: "desktop" | "drawer";
  onNavigate?: () => void;
}

export function AppSidebar({ roles, mode = "desktop", onNavigate }: AppSidebarProps) {
  const isDrawer = mode === "drawer";
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined" || isDrawer) return false;
    return window.localStorage.getItem("sidebar:collapsed") === "1";
  });
  useEffect(() => {
    if (typeof window !== "undefined" && !isDrawer) {
      window.localStorage.setItem("sidebar:collapsed", collapsed ? "1" : "0");
    }
  }, [collapsed, isDrawer]);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ Escalas: true });
  const location = useLocation();

  const items = useMemo(
    () =>
      baseItems
        .filter((i) => visible(i, roles))
        .map((i) =>
          isGroup(i) ? { ...i, children: i.children.filter((c) => visible(c, roles)) } : i,
        )
        .filter((i) => !isGroup(i) || i.children.length > 0),
    [roles],
  );

  const effectiveCollapsed = isDrawer ? false : collapsed;

  const linkClass = (active: boolean) =>
    cn(
      "flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold transition-all min-h-11",
      active
        ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--color-sidebar-primary)_22%,transparent)]"
        : "text-sidebar-foreground/72 hover:bg-sidebar-accent/55 hover:text-sidebar-foreground",
    );

  const nav = (
    <nav className="flex-1 py-4 space-y-1 px-2 overflow-y-auto">
      {items.map((item) => {
        if (isGroup(item)) {
          const anyActive = item.children.some(
            (c) => location.pathname === c.to || location.pathname.startsWith(c.to + "/"),
          );
          const open = effectiveCollapsed ? true : (openGroups[item.label] ?? anyActive);
          return (
            <div key={item.label}>
              <button
                type="button"
                onClick={() =>
                  !effectiveCollapsed && setOpenGroups((g) => ({ ...g, [item.label]: !open }))
                }
                className={cn(linkClass(anyActive), "w-full")}
                title={effectiveCollapsed ? item.label : undefined}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {!effectiveCollapsed && (
                  <>
                    <span className="flex-1 text-left">{item.label}</span>
                    <ChevronDown
                      className={cn("h-4 w-4 transition-transform", open ? "" : "-rotate-90")}
                    />
                  </>
                )}
              </button>
              {!effectiveCollapsed && open && (
                <div className="ml-3 mt-1 border-l border-sidebar-border pl-2 space-y-1">
                  {item.children.map((c) => {
                    const active =
                      location.pathname === c.to || location.pathname.startsWith(c.to + "/");
                    return (
                      <Link
                        key={c.to}
                        to={c.to}
                        onClick={onNavigate}
                        className={cn(linkClass(active), "py-2")}
                      >
                        <c.icon className="h-4 w-4 shrink-0" />
                        <span>{c.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }
        const active =
          location.pathname === item.to ||
          (item.to !== "/" && location.pathname.startsWith(item.to + "/"));
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={linkClass(active)}
            title={effectiveCollapsed ? item.label : undefined}
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {!effectiveCollapsed && <span>{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  if (isDrawer) {
    return (
      <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-2 px-4 h-16 border-b border-sidebar-border shrink-0">
          <div className="grid h-9 w-9 place-items-center rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground">
            <Stethoscope className="h-5 w-5 shrink-0" />
          </div>
          <span className="font-bold text-lg tracking-tight text-sidebar-primary-foreground">
            PlantãoGo
          </span>
        </div>
        {nav}
      </div>
    );
  }

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-300 shrink-0 shadow-[18px_0_45px_-42px_black]",
        collapsed ? "w-16" : "w-60",
      )}
    >
      <div className="flex items-center gap-2 px-4 h-16 border-b border-sidebar-border">
        <div className="grid h-9 w-9 place-items-center rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground">
          <Stethoscope className="h-5 w-5 shrink-0" />
        </div>
        {!collapsed && (
          <span className="font-bold text-lg tracking-tight text-sidebar-primary-foreground">
            PlantãoGo
          </span>
        )}
      </div>
      {nav}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center justify-center h-12 border-t border-sidebar-border text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors"
      >
        {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
      </button>
    </aside>
  );
}
