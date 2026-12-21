import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * "Movimento dos Territórios" foi descontinuado: os resultados por Núcleo estão em /mapa e no
 * Perfil Territorial. A rota fica só para não quebrar links antigos.
 */
export const Route = createFileRoute("/_authenticated/indicadores-nucleos")({
  beforeLoad: () => {
    throw redirect({ to: "/mapa" });
  },
});
