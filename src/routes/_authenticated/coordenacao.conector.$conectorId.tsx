import { createFileRoute } from "@tanstack/react-router";
import { PaginaAcompanhamento } from "@/components/coordenacao/PaginaAcompanhamento";
import { tituloAbaCoordenacao } from "@/data/navegacaoCoordenacao";

export const Route = createFileRoute("/_authenticated/coordenacao/conector/$conectorId")({
  head: () => ({ meta: [{ title: tituloAbaCoordenacao("Acompanhamento do Conector") }] }),
  component: () => <PaginaAcompanhamento tipo="conector" id={Route.useParams().conectorId} />,
});
