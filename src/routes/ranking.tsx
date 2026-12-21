import { createFileRoute, redirect } from "@tanstack/react-router";

/** Link antigo: vai direto para /mapa (sem passar por /indicadores-nucleos). */
export const Route = createFileRoute("/ranking")({
  beforeLoad: () => {
    throw redirect({ to: "/mapa" });
  },
});
