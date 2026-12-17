import { useMemo, useState } from "react";
import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NavegacaoLateralCoordenacao, NavegacaoMovelCoordenacao, TrilhaNavegacaoCoordenacao } from "@/components/coordenacao/NavegacaoCoordenacao";
import { TabelaResponsiva, type ColunaTabelaResponsiva } from "@/components/coordenacao/TabelaResponsiva";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { filtrosRanking, rankingConectores, rankingNucleos, type FiltroRanking, type LinhaRanking } from "@/data/rankingCoordenacao";
import { nomeMovimento } from "@/data/movimentos";
import { itemMenuCoordenacaoPorId } from "@/data/navegacaoCoordenacao";
import { obterPainelCoordenacao } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/coordenacao/ranking")({
  head: () => ({ meta: [{ title: itemMenuCoordenacaoPorId("ranking").tituloAba }] }),
  component: RankingCoordenacao,
});

const campo = "min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function RankingCoordenacao() {
  const { perfil } = useMeuNucleo();
  const navigate = useNavigate();
  const consultar = useServerFn(obterPainelCoordenacao);
  const painel = useQuery({ queryKey: ["coordenacao", "painel-operacional"], queryFn: () => consultar(), staleTime: 60_000 });
  const [aba, setAba] = useState<"nucleos" | "conectores">("nucleos");
  const [filtro, setFiltro] = useState<FiltroRanking>("todas");
  const dados = painel.data;
  const indisponivel = Boolean(dados && ![
    dados.progressoDisponibilidade.atividades.disponivel,
    dados.progressoDisponibilidade.ambientes.disponivel,
    dados.progressoDisponibilidade.suportes.disponivel,
    dados.progressoDisponibilidade.ouvir.disponivel,
  ].every(Boolean));
  const nucleos = useMemo(() => dados ? rankingNucleos(dados, filtro) : [], [dados, filtro]);
  const conectores = useMemo(() => dados ? rankingConectores(dados, filtro) : [], [dados, filtro]);
  const linhas = aba === "nucleos" ? nucleos : conectores;

  if (perfil.perfil !== "COORDENACAO" && perfil.perfil !== "ADMINISTRADOR") return <Navigate to="/jornada" replace />;

  const colunasNucleos: ColunaTabelaResponsiva<LinhaRanking>[] = [
    { id: "posicao", rotulo: "Posição", alinhamento: "direita", render: (_linha, indice) => indice + 1 },
    { id: "nome", rotulo: "Núcleo", render: (linha) => linha.nome },
    { id: "pontos", rotulo: "Pontos", alinhamento: "direita", render: (linha) => `${linha.pontos.toLocaleString("pt-BR")} pts` },
    { id: "aprovados", rotulo: "Aprovados", alinhamento: "direita", render: (linha) => linha.aprovados },
    { id: "validacao", rotulo: "Em validação", alinhamento: "direita", render: (linha) => linha.emValidacao },
    { id: "ajustes", rotulo: "Ajustes solicitados", alinhamento: "direita", render: (linha) => linha.ajustes },
    { id: "conectores", rotulo: "Conectores ativos", alinhamento: "direita", render: (linha) => linha.conectoresAtivos ?? 0 },
  ];
  const colunasConectores: ColunaTabelaResponsiva<LinhaRanking>[] = [
    { id: "posicao", rotulo: "Posição", alinhamento: "direita", render: (_linha, indice) => indice + 1 },
    { id: "nome", rotulo: "Conector", render: (linha) => linha.nome },
    { id: "nucleo", rotulo: "Núcleo", render: (linha) => linha.nucleo },
    { id: "pontos", rotulo: "Pontos", alinhamento: "direita", render: (linha) => `${linha.pontos.toLocaleString("pt-BR")} pts` },
    { id: "aprovados", rotulo: "Aprovados", alinhamento: "direita", render: (linha) => linha.aprovados },
    { id: "validacao", rotulo: "Em validação", alinhamento: "direita", render: (linha) => linha.emValidacao },
    { id: "ajustes", rotulo: "Ajustes solicitados", alinhamento: "direita", render: (linha) => linha.ajustes },
  ];

  function exportarCsv() {
    const cabecalho = aba === "nucleos" ? ["Posição", "Núcleo", "Pontos", "Aprovados", "Em validação", "Ajustes solicitados", "Conectores ativos"] : ["Posição", "Conector", "Núcleo", "Pontos", "Aprovados", "Em validação", "Ajustes solicitados"];
    const conteudo = [cabecalho, ...linhas.map((linha, indice) => aba === "nucleos"
      ? [indice + 1, linha.nome, linha.pontos, linha.aprovados, linha.emValidacao, linha.ajustes, linha.conectoresAtivos]
      : [indice + 1, linha.nome, linha.nucleo, linha.pontos, linha.aprovados, linha.emValidacao, linha.ajustes])]
      .map((linha) => linha.map((valor) => `"${String(valor ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", conteudo], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `ranking-${aba}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const ativar = (linha: LinhaRanking) => aba === "nucleos"
    ? navigate({ to: "/coordenacao/nucleo/$nucleoId", params: { nucleoId: linha.id } })
    : navigate({ to: "/coordenacao/conector/$conectorId", params: { conectorId: linha.id } });

  return <AppShell titulo="Ranking" subtitulo="Painel da Coordenação" mostrarPontos={false} ampla jornadaResponsiva cabecalhoCoordenacao voltarSomenteMobile rotaPaiVoltar="/coordenacao">
    <TrilhaNavegacaoCoordenacao itemId="ranking" />
    <div className="grid min-w-0 gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-7">
      <NavegacaoLateralCoordenacao totalPendencias={null} itemAtivo="ranking" />
      <div className="min-w-0 space-y-5 pb-20 lg:pb-0">
        <NavegacaoMovelCoordenacao totalPendencias={null} itemAtivo="ranking" />
        <header><h2 className="font-brand text-2xl font-semibold text-brand-dark">Ranking</h2><p className="mt-1 text-sm text-muted-foreground">Classificação da rede por pontos oficiais de registros aprovados.</p></header>
        {painel.isPending ? <p role="status" className="panel rounded-xl p-5 text-sm text-muted-foreground">Carregando ranking…</p> : null}
        {painel.isError ? <div role="alert" className="rounded-xl border border-destructive/40 p-4 text-sm"><p>Falha ao carregar o ranking.</p><button type="button" className="tap mt-2 min-h-11 rounded-lg border px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => void painel.refetch()}>Tentar novamente</button></div> : null}
        {indisponivel ? <p role="status" className="panel rounded-xl p-5 text-sm text-muted-foreground">dados indisponíveis nesta versão</p> : null}
        {dados && !indisponivel ? <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div role="tablist" aria-label="Tipo de ranking" className="flex flex-wrap gap-2">
                {([ ["nucleos", "Núcleos"], ["conectores", "Conectores"] ] as const).map(([id, nome]) => <button key={id} type="button" role="tab" aria-selected={aba === id} className={`tap min-h-11 rounded-lg border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${aba === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface hover:bg-secondary"}`} onClick={() => setAba(id)}>{nome}</button>)}
              </div>
              <label className="mt-3 block max-w-sm text-sm font-medium">Filtrar por jornada<select className={`${campo} mt-1`} value={filtro} onChange={(event) => setFiltro(event.target.value as FiltroRanking)}>{filtrosRanking.map((id) => <option key={id} value={id}>{id === "todas" ? "Todas" : nomeMovimento[id]}</option>)}</select></label>
            </div>
            <button type="button" onClick={exportarCsv} className="tap inline-flex min-h-11 items-center gap-2 rounded-lg border border-input px-4 text-sm font-semibold hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Download className="h-4 w-4" aria-hidden="true" />Exportar CSV</button>
          </div>
          <TabelaResponsiva
            rotulo={`Ranking de ${aba === "nucleos" ? "Núcleos" : "Conectores"}`}
            linhas={linhas}
            chave={(linha) => linha.id}
            linhaAriaLabel={(linha) => `Abrir ${aba === "nucleos" ? "Núcleo" : "Conector"} ${linha.nome}`}
            aoAtivarLinha={ativar}
            colunas={aba === "nucleos" ? colunasNucleos : colunasConectores}
            vazia={<p className="p-4 text-sm text-muted-foreground">Nenhum registro disponível para o filtro selecionado.</p>}
          />
        </> : null}
      </div>
    </div>
  </AppShell>;
}
