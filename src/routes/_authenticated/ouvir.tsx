import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { EtapaOuvir } from "@/components/jornada/EtapaOuvir";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";

export const Route = createFileRoute("/_authenticated/ouvir")({
  head: () => ({ meta: [
    { title: "Ouvir · Instrumentos de campo — ROTA da Inovação" },
    { name: "description", content: "Instrumentos de escuta territorial da ROTA da Inovação." },
  ] }),
  component: () => <MeuNucleoProvider><AppShell titulo="OUVIR" subtitulo="Instrumentos de campo" mostrarPontos={false} ampla jornadaResponsiva><EtapaOuvir /></AppShell></MeuNucleoProvider>,
});
