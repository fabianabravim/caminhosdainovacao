import { createFileRoute, Navigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { RelatoriosJornada } from "@/components/jornada/RelatoriosJornada";
import { RegistroAtividadeProvider } from "@/components/jornada/RegistroAtividade";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { useMeuNucleo } from "@/context/meuNucleoBase";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — Caminhos da Inovação" },
      { name: "description", content: "Acompanhamento dos relatórios do projeto pela Coordenação." },
      { property: "og:title", content: "Relatórios — Caminhos da Inovação" },
      { property: "og:description", content: "Acompanhamento dos relatórios do projeto pela Coordenação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <MeuNucleoProvider>
      <RegistroAtividadeProvider>
        <RelatoriosPage />
      </RegistroAtividadeProvider>
    </MeuNucleoProvider>
  ),
});

function RelatoriosPage() {
  const { perfil } = useMeuNucleo();
  if (perfil.perfil === "CONECTOR") return <Navigate to="/jornada" replace />;

  return (
    <AppShell titulo="Relatórios" subtitulo="Área da Coordenação" mostrarPontos={false} ampla jornadaResponsiva>
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-lg bg-brand-dark px-5 py-8 text-primary-foreground sm:px-8">
          <div className="topo-lines absolute inset-0 opacity-35" />
          <div className="relative max-w-2xl">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-energy">Acompanhamento de entregas</p>
            <h2 className="mt-2 font-brand-condensed text-4xl font-semibold">Relatórios do projeto</h2>
            <p className="mt-3 text-sm leading-relaxed text-primary-foreground/68">Consulte os relatórios enviados e registre novas entregas para análise da Coordenação.</p>
          </div>
        </section>
        <RelatoriosJornada />
      </div>
    </AppShell>
  );
}
