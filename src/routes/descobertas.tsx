import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Rota mantida só para não quebrar links antigos: o conteúdo demonstrativo saiu e os resultados
 * reais dos Núcleos estão em /mapa. Como /mapa exige login, quem não estiver autenticado passa
 * pelo /entrar e volta ao mapa.
 */
export const Route = createFileRoute("/descobertas")({
  beforeLoad: () => {
    throw redirect({ to: "/mapa" });
  },
});
