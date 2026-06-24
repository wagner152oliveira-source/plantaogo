import {
  Outlet,
  Link,
  createRootRoute,
  HeadContent,
  Scripts,
  useNavigate,
  useLocation,
} from "@tanstack/react-router";
import appCss from "../styles.css?url";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { Bell, LogOut, User as UserIcon, Menu, Stethoscope } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";

const PUBLIC_PATHS = new Set<string>(["/login", "/solicitar-acesso"]);

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procura não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "PlantãoGo — Gestão de Plantões" },
      { name: "description", content: "Sistema de gestão de plantões" },
      { property: "og:title", content: "PlantãoGo — Gestão de Plantões" },
      { name: "twitter:title", content: "PlantãoGo — Gestão de Plantões" },
      { property: "og:description", content: "Sistema de gestão de plantões" },
      { name: "twitter:description", content: "Sistema de gestão de plantões" },
      {
        property: "og:image",
        content:
          "https://storage.googleapis.com/gpt-engineer-file-uploads/0F22pNOSRGORmTQIVWBg7ilU1Pn1/social-images/social-1779132855201-Gemini_Generated_Image_my2nbimy2nbimy2n.webp",
      },
      {
        name: "twitter:image",
        content:
          "https://storage.googleapis.com/gpt-engineer-file-uploads/0F22pNOSRGORmTQIVWBg7ilU1Pn1/social-images/social-1779132855201-Gemini_Generated_Image_my2nbimy2nbimy2n.webp",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#1e3a8a" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "PlantãoGo" },
      { name: "mobile-web-app-capable", content: "yes" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      // Preconnect ao backend para reduzir latência da primeira requisição de auth
      {
        rel: "preconnect",
        href: "https://ictccqoifzpryzrmfawh.supabase.co",
        crossOrigin: "anonymous",
      },
      { rel: "dns-prefetch", href: "https://ictccqoifzpryzrmfawh.supabase.co" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // Carrega a fonte sem bloquear o render (estratégia print->all)
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
        media: "print",
        onLoad: "this.media='all'",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            gcTime: 5 * 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <AppShell />
    </QueryClientProvider>
  );
}

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { session, roles, profile, loading } = useAuth();
  const isPublic = PUBLIC_PATHS.has(location.pathname);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (loading) return;
    if (!session && !isPublic) {
      navigate({ to: "/login" });
    }
  }, [loading, session, isPublic, location.pathname, navigate]);

  if (isPublic) {
    return (
      <>
        <Outlet />
        <Toaster richColors position="top-right" />
      </>
    );
  }

  if (loading || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        Carregando...
      </div>
    );
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  }

  if (profile?.status && profile.status !== "ativo") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
        <div className="w-full max-w-md rounded-lg border bg-card p-6 text-center shadow-sm">
          <Stethoscope className="h-10 w-10 text-primary mx-auto mb-3" />
          <h1 className="text-lg font-semibold">Acesso aguardando aprovação</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Seu cadastro foi recebido, mas ainda precisa ser aprovado por um administrador da
            unidade.
          </p>
          <Button className="mt-5 w-full" variant="outline" onClick={handleLogout}>
            Voltar ao login
          </Button>
        </div>
        <Toaster richColors position="top-right" />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden">
      <AppSidebar roles={roles} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b bg-card flex items-center justify-between px-3 sm:px-6 shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <button
                  className="md:hidden p-2 -ml-1 rounded-lg hover:bg-accent transition-colors text-foreground"
                  aria-label="Abrir menu"
                >
                  <Menu className="h-6 w-6" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-72 max-w-[85vw]">
                <VisuallyHidden>
                  <SheetTitle>Menu de navegação</SheetTitle>
                </VisuallyHidden>
                <AppSidebar
                  roles={roles}
                  mode="drawer"
                  onNavigate={() => setMobileNavOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <Link
              to="/"
              className="md:hidden flex items-center gap-2 min-w-0"
              aria-label="PlantãoGo"
            >
              <Stethoscope className="h-6 w-6 text-primary shrink-0" />
              <span className="font-bold text-base text-foreground truncate">PlantãoGo</span>
            </Link>
            <div className="hidden md:block min-w-0">
              <h2 className="text-sm font-medium text-muted-foreground">Bem-vindo(a),</h2>
              <p className="text-sm font-semibold text-foreground truncate">
                {profile?.full_name || session.user.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-3 shrink-0">
            <button
              className="relative p-2 rounded-lg hover:bg-accent transition-colors"
              aria-label="Notificações"
            >
              <Bell className="h-5 w-5 text-muted-foreground" />
            </button>
            <div className="hidden sm:flex h-9 w-9 rounded-full bg-primary items-center justify-center">
              <UserIcon className="h-4 w-4 text-primary-foreground" />
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg hover:bg-accent transition-colors text-muted-foreground"
              title="Sair"
              aria-label="Sair"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 pb-20 md:pb-6">
          <Outlet />
        </main>
      </div>
      <MobileBottomNav />
      <Toaster richColors position="top-right" />
    </div>
  );
}
