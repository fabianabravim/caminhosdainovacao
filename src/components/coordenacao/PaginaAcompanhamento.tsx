import { Navigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { AcompanhamentoMissoes } from "@/components/coordenacao/AcompanhamentoMissoes";
import { TrilhaNavegacaoCoordenacao } from "@/components/coordenacao/NavegacaoCoordenacao";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { obterPainelCoordenacao } from "@/lib/admin.functions";

export function PaginaAcompanhamento({ tipo, id }: { tipo: "nucleo" | "conector"; id: string }) {
  const { perfil } = useMeuNucleo();
  const consultar = useServerFn(obterPainelCoordenacao);
  const painel = useQuery({ queryKey: ["coordenacao", "painel-operacional"], queryFn: () => consultar(), staleTime: 60_000 });
  if (perfil.perfil !== "COORDENACAO" && perfil.perfil !== "ADMINISTRADOR") return <Navigate to="/jornada" replace />;
  const rotulo = tipo === "nucleo" ? "Núcleo" : "Conector";
  const nucleo = painel.data?.porNucleo.find((item) => item.id === id);
  const conector = painel.data?.porConector.find((item) => item.id === id);
  const pessoaNome = tipo === "nucleo" ? nucleo?.nome : conector?.nome;
  const pessoaDetalhes = tipo === "nucleo"
    ? nucleo ? `${nucleo.conectoresAtivos} Conectores ativos · ${nucleo.registros} registros oficiais` : ""
    : conector ? `${conector.nucleoId ? painel.data?.porNucleo.find((n) => n.id === conector.nucleoId)?.nome ?? "Núcleo não identificado" : "Sem Núcleo vinculado"} · ${conector.registrosRealizados} registros oficiais` : "";
  const progresso = tipo === "nucleo"
    ? painel.data?.progressoPorNucleo.find((item) => item.id === id)
    : painel.data?.progressoPorConector.find((item) => item.id === id);
  const disponibilidade = painel.data?.progressoDisponibilidade;
  const fontesDisponiveis = Boolean(disponibilidade
    && disponibilidade.atividades.disponivel
    && disponibilidade.ambientes.disponivel
    && disponibilidade.suportes.disponivel
    && disponibilidade.ouvir.disponivel);

  return <AppShell titulo={`Acompanhamento do ${rotulo}`} subtitulo="Progresso por missão e movimento" mostrarPontos={false} ampla jornadaResponsiva cabecalhoCoordenacao voltarSomenteMobile rotaPaiVoltar="/coordenacao">
    <div className="mx-auto max-w-6xl space-y-6">
      <TrilhaNavegacaoCoordenacao rotuloAtual={`Acompanhamento do ${rotulo}`} />
      {painel.isPending ? <p role="status" className="text-sm text-muted-foreground">Carregando dados do acompanhamento…</p>
        : painel.isError ? <p role="status" className="rounded-xl border border-border p-5 text-sm text-muted-foreground">dados indisponíveis nesta versão</p>
          : !pessoaNome || !progresso ? <p role="status" className="rounded-xl border border-border p-5 text-sm text-muted-foreground">dados indisponíveis nesta versão</p>
            : <>
              <section className="panel rounded-2xl p-5">
                <h2 className="font-brand text-xl font-semibold">{pessoaNome}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{pessoaDetalhes}</p>
                <p className="mt-3 text-sm font-semibold">Pontos por missão: {fontesDisponiveis ? `${progresso.pontuacao.toLocaleString("pt-BR")} pts` : "dados indisponíveis nesta versão"}</p>
              </section>
              <AcompanhamentoMissoes progresso={progresso} disponibilidade={{
                atividades: disponibilidade?.atividades ?? { disponivel: false },
                ambientes: disponibilidade?.ambientes ?? { disponivel: false },
                suportes: disponibilidade?.suportes ?? { disponivel: false },
                ouvir: disponibilidade?.ouvir ?? { disponivel: false },
              }} />
            </>}
    </div>
  </AppShell>;
}
