import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ConteudoArticulacoesRealizadas } from "@/components/jornada/PaginasRegistroMissao";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";

export const Route = createFileRoute("/_authenticated/articulacoes-realizadas")({
  validateSearch: (search: Record<string, unknown>): { cadastro?: "novo"; id?: string } => ({
    ...(search["cadastro"] === "novo" ? { cadastro: "novo" as const } : {}),
    ...(typeof search["id"] === "string" && search["id"] ? { id: search["id"] } : {}),
  }),
  head: () => ({ meta: [{ title: "Articulações Realizadas — ROTA da Inovação" }] }),
  component: ArticulacoesRealizadasPage,
});

function ArticulacoesRealizadasPage() {
  const { id } = Route.useSearch();
  // `cadastro=novo` (ou nenhum parâmetro) abre um registro novo; `id` retoma rascunho ou ajustes.
  return <MeuNucleoProvider>
    <AppShell titulo="Articulações Realizadas" subtitulo="Articular" mostrarPontos={false} ampla jornadaResponsiva>
      <div className="space-y-4">
        <ConteudoArticulacoesRealizadas id={id} />
      </div>
    </AppShell>
  </MeuNucleoProvider>;
}
