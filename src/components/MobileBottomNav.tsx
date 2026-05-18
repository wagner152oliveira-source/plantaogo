import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarDays,
  ArrowLeftRight,
  BookOpen,
  Bell,
  User as UserIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { label: "Início", to: "/", icon: LayoutDashboard, match: (p: string) => p === "/" },
  {
    label: "Escala",
    to: "/escala",
    icon: CalendarDays,
    match: (p: string) => p.startsWith("/escala"),
  },
  {
    label: "Protocolos",
    to: "/prescricoes-protocolos",
    icon: BookOpen,
    match: (p: string) => p.startsWith("/prescricoes-protocolos"),
  },
  {
    label: "Trocas",
    to: "/trocas",
    icon: ArrowLeftRight,
    match: (p: string) => p.startsWith("/trocas"),
  },
  {
    label: "Avisos",
    to: "/solicitacoes",
    icon: Bell,
    match: (p: string) => p.startsWith("/solicitacoes"),
  },
  {
    label: "Perfil",
    to: "/profissionais",
    icon: UserIcon,
    match: (p: string) => p.startsWith("/profissionais"),
  },
] as const;

export function MobileBottomNav() {
  const location = useLocation();
  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border h-16 flex items-stretch justify-around"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Navegação principal"
    >
      {items.map((item) => {
        const active = item.match(location.pathname);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              "flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <item.icon className={cn("h-5 w-5", active && "stroke-[2.5]")} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
