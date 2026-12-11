import { createFileRoute, useLocation } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { MapeamentoSuporte } from "@/components/jornada/MapeamentoSuporte";
import { cadastroIniciadoPorMissao } from "@/components/jornada/registroAtividadeBase";
import { missaoSuporteId } from "@/data/mapeamentoSuporte";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";

export const Route = createFileRoute("/_authenticated/mapeamento-suporte")({
  validateSearch: (search: Record<string, unknown>): { cadastro?: "novo" } =>
    search["cadastro"] === "novo" ? { cadastro: "novo" } : {},
  head: () => ({ meta: [{ title: "Mapeamento de suporte — ROTA da Inovação" }] }),
  component: MapeamentoSuportePage,
});

function MapeamentoSuportePage() {
  const { cadastro } = Route.useSearch();
  const location = useLocation();
  const iniciarCadastro = cadastro === "novo" && cadastroIniciadoPorMissao(location.state, missaoSuporteId);
  return <MeuNucleoProvider>
    <AppShell titulo="Mapeamento de suporte" subtitulo="Reconhecer · Dados Secundários" mostrarPontos={false} ampla jornadaResponsiva>
      <MapeamentoSuporte key={iniciarCadastro ? "missao" : "lista"} iniciarCadastro={iniciarCadastro} />
    </AppShell>
  </MeuNucleoProvider>;
}
