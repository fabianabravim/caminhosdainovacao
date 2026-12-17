import { createFileRoute } from "@tanstack/react-router";
import { PaginaAcompanhamento } from "@/components/coordenacao/PaginaAcompanhamento";
import { tituloAbaCoordenacao } from "@/data/navegacaoCoordenacao";

export const Route = createFileRoute("/_authenticated/coordenacao/nucleo/$nucleoId")({
  head: () => ({ meta: [{ title: tituloAbaCoordenacao("Acompanhamento do Núcleo") }] }),
  component: () => <PaginaAcompanhamento tipo="nucleo" id={Route.useParams().nucleoId} />,
});
