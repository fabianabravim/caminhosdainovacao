import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ConteudoMapeamentoLacunas } from "@/components/jornada/PaginasRegistroMissao";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";

export const Route = createFileRoute("/_authenticated/mapeamento-lacunas")({
  validateSearch: (search: Record<string, unknown>): { id?: string } =>
    typeof search["id"] === "string" && search["id"] ? { id: search["id"] } : {},
  head: () => ({ meta: [{ title: "Mapeamento de Lacunas — ROTA da Inovação" }] }),
  component: MapeamentoLacunasPage,
});

function MapeamentoLacunasPage() {
  const { id } = Route.useSearch();
  return <MeuNucleoProvider>
    <AppShell titulo="Mapeamento de Lacunas" subtitulo="Traduzir" mostrarPontos={false} ampla jornadaResponsiva>
      <div className="space-y-4">
        <ConteudoMapeamentoLacunas id={id} />
      </div>
    </AppShell>
  </MeuNucleoProvider>;
}
