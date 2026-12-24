import { createFileRoute } from "@tanstack/react-router";
import { PaginaSecaoWiki } from "@/components/wiki/PaginasWiki";
import { obterSecao } from "@/data/wiki";

export const Route = createFileRoute("/_authenticated/wiki/$secao/")({
  head: ({ params }) => ({
    meta: [{ title: `${obterSecao(params.secao)?.titulo ?? "Não encontrado"} — Wiki da Inovação` }],
  }),
  component: RotaSecaoWiki,
});

function RotaSecaoWiki() {
  const { secao } = Route.useParams();
  return <PaginaSecaoWiki secaoId={secao} />;
}
