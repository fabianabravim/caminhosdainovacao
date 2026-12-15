import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { EtapaOuvir } from "@/components/jornada/EtapaOuvir";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { z } from "zod";

const searchSchema = z.object({
  instrumento: z.enum(["gestores_publicos", "setor_produtivo", "instituicoes_pesquisa_inovacao", "inovadores"]).optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/ouvir")({
  validateSearch: searchSchema,
  head: () => ({ meta: [
    { title: "Ouvir · Instrumentos de campo — ROTA da Inovação" },
    { name: "description", content: "Instrumentos de escuta territorial da ROTA da Inovação." },
  ] }),
  component: OuvirPage,
});

function OuvirPage() {
  const { instrumento } = Route.useSearch();
  return <MeuNucleoProvider><AppShell titulo="OUVIR" subtitulo="Instrumentos de campo" mostrarPontos={false} ampla jornadaResponsiva><EtapaOuvir {...(instrumento ? { focoInstrumento: instrumento } : {})} /></AppShell></MeuNucleoProvider>;
}
