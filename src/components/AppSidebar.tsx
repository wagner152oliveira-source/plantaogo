import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarDays,
  ArrowLeftRight,
  Users,
  Building2,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/hooks/use-auth";

const baseItems = [
  { label: "Painel", to: "/", icon: LayoutDashboard, roles: null as AppRole[] | null },
  { label: "Escala", to: "/escala", icon: CalendarDays, roles: null },
  { label: "Trocas", to: "/trocas", icon: ArrowLeftRight, roles: null },
  { label: "Profissionais", to: "/profissionais", icon: Users, roles: null },
  { label: "Unidades", to: "/unidades", icon: Building2, roles: null },
  { label: "Solicitações", to: "/solicitacoes", icon: UserPlus, roles: ["admin", "gestor"] as AppRole[] },
  { label: "Auditoria", to: "/auditoria", icon: ClipboardList, roles: ["admin", "gestor"] as AppRole[] },
];

export function AppSidebar({ roles }: { roles: AppRole[] }) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  const navItems = baseItems.filter(
    (i) => !i.roles || i.roles.some((r) => roles.includes(r))
  );

  return (
    <aside
      className={cn(
        "flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-300 shrink-0",
        collapsed ? "w-16" : "w-60"
      )}
    >
      <div className="flex items-center gap-2 px-4 h-16 border-b border-sidebar-border">
        <Stethoscope className="h-7 w-7 text-sidebar-primary shrink-0" />
        {!collapsed && (
          <span className="font-bold text-lg tracking-tight text-sidebar-primary-foreground">
            PlantãoGo
          </span>
        )}
      </div>

      <nav className="flex-1 py-4 space-y-1 px-2">
        {navItems.map((item) => {
          const active = location.pathname === item.to || (item.to !== "/" && location.pathname.startsWith(item.to));
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
              title={collapsed ? item.label : undefined}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center justify-center h-12 border-t border-sidebar-border text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors"
      >
        {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
      </button>
    </aside>
  );
}
