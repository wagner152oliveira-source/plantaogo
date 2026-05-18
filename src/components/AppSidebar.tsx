import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard, CalendarDays, ArrowLeftRight, Users, Building2,
  ClipboardList, ChevronLeft, ChevronRight, ChevronDown, Stethoscope,
  UserPlus, ShieldCheck, Upload, Plus, Eye,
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
    label: "Escalas", icon: CalendarDays, roles: null, children: [
      { label: "Visualizar", to: "/escala", icon: Eye, roles: null },
      { label: "Importar", to: "/escala/importar", icon: Upload, roles: ["admin", "gestor"] },
      { label: "Cadastrar Manual", to: "/escala/manual", icon: Plus, roles: ["admin", "gestor"] },
    ],
  },
  { label: "Trocas", to: "/trocas", icon: ArrowLeftRight, roles: null },
  { label: "Profissionais", to: "/profissionais", icon: Users, roles: ["admin", "gestor"] },
  { label: "Unidades", to: "/unidades", icon: Building2, roles: ["admin"] },
  { label: "Solicitações", to: "/solicitacoes", icon: UserPlus, roles: ["admin", "gestor"] },
  { label: "Super Admin", to: "/admin", icon: ShieldCheck, roles: ["admin"] },
  { label: "Auditoria", to: "/auditoria", icon: ClipboardList, roles: ["admin", "gestor"] },
];

function visible(item: Item, roles: AppRole[]): boolean {
  if (!item.roles) return true;
  return item.roles.some((r) => roles.includes(r));
}

export function AppSidebar({ roles }: { roles: AppRole[] }) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("sidebar:collapsed") === "1";
  });
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("sidebar:collapsed", collapsed ? "1" : "0");
    }
  }, [collapsed]);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ Escalas: true });
  const location = useLocation();

  const items = useMemo(() => baseItems
    .filter((i) => visible(i, roles))
    .map((i) => isGroup(i) ? { ...i, children: i.children.filter((c) => visible(c, roles)) } : i)
    .filter((i) => !isGroup(i) || i.children.length > 0), [roles]);

  const linkClass = (active: boolean) => cn(
    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
    active ? "bg-sidebar-accent text-sidebar-accent-foreground"
           : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
  );

  return (
    <aside className={cn(
      "flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-300 shrink-0",
      collapsed ? "w-16" : "w-60"
    )}>
      <div className="flex items-center gap-2 px-4 h-16 border-b border-sidebar-border">
        <Stethoscope className="h-7 w-7 text-sidebar-primary shrink-0" />
        {!collapsed && <span className="font-bold text-lg tracking-tight text-sidebar-primary-foreground">PlantãoGo</span>}
      </div>
      <nav className="flex-1 py-4 space-y-1 px-2 overflow-y-auto">
        {items.map((item) => {
          if (isGroup(item)) {
            const anyActive = item.children.some((c) => location.pathname === c.to || location.pathname.startsWith(c.to + "/"));
            const open = collapsed ? true : (openGroups[item.label] ?? anyActive);
            return (
              <div key={item.label}>
                <button
                  type="button"
                  onClick={() => !collapsed && setOpenGroups((g) => ({ ...g, [item.label]: !open }))}
                  className={cn(linkClass(anyActive), "w-full")}
                  title={collapsed ? item.label : undefined}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="flex-1 text-left">{item.label}</span>
                      <ChevronDown className={cn("h-4 w-4 transition-transform", open ? "" : "-rotate-90")} />
                    </>
                  )}
                </button>
                {!collapsed && open && (
                  <div className="ml-3 mt-1 border-l border-sidebar-border pl-2 space-y-1">
                    {item.children.map((c) => {
                      const active = location.pathname === c.to || location.pathname.startsWith(c.to + "/");
                      return (
                        <Link key={c.to} to={c.to} className={cn(linkClass(active), "py-2")}>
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
          const active = location.pathname === item.to || (item.to !== "/" && location.pathname.startsWith(item.to + "/"));
          return (
            <Link key={item.to} to={item.to} className={linkClass(active)} title={collapsed ? item.label : undefined}>
              <item.icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>
      <button onClick={() => setCollapsed(!collapsed)}
        className="flex items-center justify-center h-12 border-t border-sidebar-border text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors">
        {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
      </button>
    </aside>
  );
}
