import { createFileRoute } from "@tanstack/react-router";
import { PaginaArtigoWiki } from "@/components/wiki/PaginasWiki";
import { obterArtigo } from "@/data/wiki";

export const Route = createFileRoute("/_authenticated/wiki/$secao/$artigo")({
  head: ({ params }) => ({
    meta: [{ title: `${obterArtigo(params.secao, params.artigo)?.titulo ?? "Não encontrado"} — Wiki da Inovação` }],
  }),
  component: RotaArtigoWiki,
});

function RotaArtigoWiki() {
  const { secao, artigo } = Route.useParams();
  return <PaginaArtigoWiki secaoId={secao} artigoId={artigo} />;
}
