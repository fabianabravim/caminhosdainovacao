import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { MapeamentoSuporte } from "@/components/jornada/MapeamentoSuporte";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";

export const Route = createFileRoute("/_authenticated/mapeamento-suporte")({
  validateSearch: (search: Record<string, unknown>): { cadastro?: "novo" } =>
    search["cadastro"] === "novo" ? { cadastro: "novo" } : {},
  head: () => ({ meta: [{ title: "Mapeamento de suporte — ROTA da Inovação" }] }),
  component: MapeamentoSuportePage,
});

function MapeamentoSuportePage() {
  const { cadastro } = Route.useSearch();
  const iniciarCadastro = cadastro === "novo";
  return <MeuNucleoProvider>
    <AppShell titulo="Mapeamento de suporte" subtitulo="Reconhecer" mostrarPontos={false} ampla jornadaResponsiva>
      <MapeamentoSuporte key={iniciarCadastro ? "missao" : "lista"} iniciarCadastro={iniciarCadastro} />
    </AppShell>
  </MeuNucleoProvider>;
}
