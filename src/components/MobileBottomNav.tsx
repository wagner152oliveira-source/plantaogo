import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarDays,
  ArrowLeftRight,
  Bell,
  ScanFace,
  BriefcaseBusiness,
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
    label: "Presença",
    to: "/presenca",
    icon: ScanFace,
    match: (p: string) => p.startsWith("/presenca"),
  },
  {
    label: "Trocas",
    to: "/trocas",
    icon: ArrowLeftRight,
    match: (p: string) => p.startsWith("/trocas"),
  },
  {
    label: "Vagas",
    to: "/vagas",
    icon: BriefcaseBusiness,
    match: (p: string) => p.startsWith("/vagas"),
  },
  {
    label: "Avisos",
    to: "/avisos",
    icon: Bell,
    match: (p: string) => p.startsWith("/avisos"),
  },
] as const;

export function MobileBottomNav() {
  const location = useLocation();
  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card/92 backdrop-blur-xl border-t border-border/80 h-16 flex items-stretch justify-around"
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
              "flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors",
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
