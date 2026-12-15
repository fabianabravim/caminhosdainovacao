import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { nucleos } from "@/data/nucleos";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";

export const Route = createFileRoute("/ranking")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/entrar", search: { retorno: location.href } });
    }
    return { user: data.user };
  },
  head: () => ({
    meta: [
      { title: "Movimento dos Territórios — Caminhos da Inovação" },
      {
        name: "description",
        content: "Acompanhe o Movimento dos Territórios. A classificação será apresentada após a consolidação dos dados oficiais.",
      },
      { property: "og:title", content: "Movimento dos Territórios" },
      {
        property: "og:description",
        content: "Os indicadores e a classificação serão apresentados após a consolidação dos dados oficiais.",
      },
    ],
  }),
  component: Ranking,
});

const indicadores = [
  { nome: "Impacto territorial", valor: "—" },
  { nome: "Evolução territorial", valor: "—" },
  { nome: "Colaboração", valor: "—" },
  { nome: "Conexões territoriais", valor: "—" },
  { nome: "Descobertas territoriais", valor: "—" },
];

function Ranking() {
  return <MeuNucleoProvider><RankingConteudo /></MeuNucleoProvider>;
}

function RankingConteudo() {
  return (
    <AppShell titulo="Movimento dos Territórios" jornadaResponsiva>
      <div className="space-y-6">
        <section aria-labelledby="indicadores-territorios">
          <h2 id="indicadores-territorios" className="font-display text-lg font-semibold">Indicadores dos Núcleos</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {indicadores.map(({ nome, valor }) => (
              <article key={nome} className="panel min-w-0 rounded-2xl p-4">
                <h3 className="min-h-10 text-xs font-medium leading-snug text-muted-foreground">{nome}</h3>
                <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-primary">
                  {valor}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="nucleos-territoriais">
          <div className="panel rounded-2xl p-4 sm:p-5">
            <h2 id="nucleos-territoriais" className="font-display text-lg font-semibold">Núcleos participantes</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground" role="status">
              Os indicadores territoriais serão apresentados após a consolidação e validação dos dados oficiais da plataforma.
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {nucleos.map(({ id, nome }) => (
                <li key={id} className="rounded-xl border border-border/70 bg-surface/60 px-3 py-3 text-sm font-medium">
                  {nome}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
