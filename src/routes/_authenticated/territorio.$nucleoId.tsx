import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { TrilhaNavegacaoCoordenacao } from "@/components/coordenacao/NavegacaoCoordenacao";
import { PerfilTerritorial } from "@/components/territorio/PerfilTerritorial";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { areaPerfilTerritorial, type AreaPerfilTerritorial } from "@/data/territorios.config";

/** Aba ausente ou inválida cai em "resultados" (valor padrão). */
export function validarBuscaPerfilTerritorial(search: Record<string, unknown>): { aba?: AreaPerfilTerritorial } {
  return { aba: areaPerfilTerritorial(search["aba"]) };
}

export const Route = createFileRoute("/_authenticated/territorio/$nucleoId")({
  validateSearch: validarBuscaPerfilTerritorial,
  head: () => ({
    meta: [
      { title: "Perfil territorial — Caminhos da Inovação" },
      {
        name: "description",
        content:
          "Conheça o território do Núcleo: resultados aprovados, vocações, potencialidades, desafios e inovação.",
      },
      { property: "og:title", content: "Perfil territorial — Caminhos da Inovação" },
      {
        property: "og:description",
        content: "Inteligência territorial capixaba: resultados aprovados do trabalho de campo e conhecimento de referência.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PerfilTerritorialPage,
});

function PerfilTerritorialPage() {
  return (
    <MeuNucleoProvider>
      <PerfilTerritorialConteudo />
    </MeuNucleoProvider>
  );
}

function PerfilTerritorialConteudo() {
  const { nucleoId } = Route.useParams();
  const { aba } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { perfil } = useMeuNucleo();
  const cabecalhoCoordenacao = perfil.perfil === "COORDENACAO" || perfil.perfil === "ADMINISTRADOR";
  const selecionarAba = (proxima: AreaPerfilTerritorial) => {
    void navigate({ search: { aba: proxima } });
  };
  return (
    <AppShell
      titulo="Perfil territorial"
      mostrarPontos={false}
      ampla
      jornadaResponsiva
      cabecalhoCoordenacao={cabecalhoCoordenacao}
      voltarSomenteMobile={cabecalhoCoordenacao}
      rotaPaiVoltar={cabecalhoCoordenacao ? "/mapa" : undefined}
    >
      {cabecalhoCoordenacao ? (
        <TrilhaNavegacaoCoordenacao itemId="mapa-nucleos" intermediario={{ rotulo: "Mapa dos Núcleos", destino: "/mapa" }} rotuloAtual="Perfil territorial" />
      ) : null}
      <PerfilTerritorial nucleoId={nucleoId} aba={areaPerfilTerritorial(aba)} aoSelecionarAba={selecionarAba} />
    </AppShell>
  );
}
