import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { RevisaoEntrevistasOuvir } from "@/components/jornada/RevisaoEntrevistasOuvir";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";

export const Route = createFileRoute("/_authenticated/ouvir-validacao")({
  head: () => ({ meta: [
    { title: "Validação de entrevistas OUVIR — ROTA da Inovação" },
    { name: "description", content: "Avaliação das entrevistas enviadas pelos Conectores." },
  ] }),
  component: () => <MeuNucleoProvider><AppShell titulo="Validação de entrevistas" subtitulo="Coordenação" mostrarPontos={false} ampla jornadaResponsiva><RevisaoEntrevistasOuvir /></AppShell></MeuNucleoProvider>,
});
