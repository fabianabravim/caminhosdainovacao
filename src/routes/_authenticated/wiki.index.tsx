import { createFileRoute } from "@tanstack/react-router";
import { PaginaInicialWiki } from "@/components/wiki/PaginasWiki";

export const Route = createFileRoute("/_authenticated/wiki/")({
  head: () => ({ meta: [{ title: "Wiki da Inovação — Caminhos da Inovação" }] }),
  component: PaginaInicialWiki,
});
