import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/escala")({
  component: () => <Outlet />,
  head: () => ({ meta: [{ title: "Escalas — PlantãoGo" }] }),
});
