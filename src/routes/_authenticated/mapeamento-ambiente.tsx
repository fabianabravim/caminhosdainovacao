import { createFileRoute, Link, Navigate, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/AppShell";
import { DiagnosticoPerfilAcesso } from "@/components/jornada/DiagnosticoPerfilAcesso";
import { MapeamentoAmbiente } from "@/components/jornada/MapeamentoAmbiente";
import { cadastroIniciadoPorMissao } from "@/components/jornada/registroAtividadeBase";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { souCoordenacaoOuAdministrador } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/mapeamento-ambiente")({
  validateSearch: (search: Record<string, unknown>): { cadastro?: "novo"; diagnostico?: "perfil" } => ({
    ...(search["cadastro"] === "novo" ? { cadastro: "novo" } : {}),
    ...(search["diagnostico"] === "perfil" ? { diagnostico: "perfil" } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Mapeamento de ambientes — ROTA da Inovação" },
      {
        name: "description",
        content: "Cadastre e acompanhe o mapeamento de ambientes de inovação no Espírito Santo.",
      },
    ],
  }),
  component: MapeamentoAmbientePage,
});

function MapeamentoAmbientePage() {
  const { cadastro, diagnostico } = Route.useSearch();
  const location = useLocation();
  const iniciarCadastro = cadastro === "novo" && cadastroIniciadoPorMissao(location.state, "exp-ambiente");
  const verificarPermissao = useServerFn(souCoordenacaoOuAdministrador);
  const permissao = useQuery({
    queryKey: ["mapeamento-ambiente", "permissao-diagnostico"],
    queryFn: () => verificarPermissao(),
    retry: false,
  });

  if (diagnostico === "perfil" && permissao.isLoading) {
    return <AppShell titulo="Diagnóstico de Perfil e Acesso" mostrarPontos={false} ampla><p className="py-12 text-center text-sm text-muted-foreground">Verificando permissões…</p></AppShell>;
  }
  if (diagnostico === "perfil" && !permissao.data?.podeRevisar) {
    return <Navigate to="/mapeamento-ambiente" search={{}} replace />;
  }

  return (
    <AppShell
      titulo={diagnostico ? "Diagnóstico de Perfil e Acesso" : "Mapeamento de ambientes"}
      subtitulo={diagnostico ? "Verificação somente de leitura" : "Reconhecer · Dados Secundários"}
      mostrarPontos={false}
      ampla
      jornadaResponsiva
    >
      {diagnostico === "perfil" ? (
        <div className="space-y-5">
          <Link to="/mapeamento-ambiente" search={{}} className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary hover:bg-secondary">
            Voltar ao Mapeamento de Ambientes
          </Link>
          <DiagnosticoPerfilAcesso />
        </div>
      ) : (
        <div className="space-y-4">
          {permissao.data?.podeRevisar ? (
            <Link to="/mapeamento-ambiente" search={{ diagnostico: "perfil" }} className="inline-flex min-h-10 items-center rounded-full border border-primary/25 bg-primary/5 px-4 text-sm font-semibold text-primary hover:bg-primary/10">
              Diagnóstico de Perfil e Acesso
            </Link>
          ) : null}
          <MeuNucleoProvider>
            <MapeamentoAmbiente key={iniciarCadastro ? "missao" : "lista"} iniciarCadastro={iniciarCadastro} />
          </MeuNucleoProvider>
        </div>
      )}
    </AppShell>
  );
}
