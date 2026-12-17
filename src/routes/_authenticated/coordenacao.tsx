import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, Navigate, Outlet, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Activity, BarChart3, CheckCircle2, CircleDashed, Clock3, FileText, MapPinned, RotateCcw, Users, Workflow } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NavegacaoLateralCoordenacao, NavegacaoMovelCoordenacao, TrilhaNavegacaoCoordenacao } from "@/components/coordenacao/NavegacaoCoordenacao";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { rotuloHistorico, rotuloMes, rotuloSituacao, situacaoNucleo, tomDoNumero } from "@/data/painelCoordenacao.apresentacao";
import { obterPainelCoordenacao } from "@/lib/admin.functions";
import { TabelaResponsiva } from "@/components/coordenacao/TabelaResponsiva";
import { contarPendenciasPainel } from "@/data/centralAprovacoes";
import { itemMenuCoordenacaoPorId, itemMenuCoordenacaoPorSecao } from "@/data/navegacaoCoordenacao";
import { z } from "zod";
import { rankingConectores, rankingNucleos } from "@/data/rankingCoordenacao";
import { FaixaPendenciasJornada } from "@/components/coordenacao/FaixaPendenciasJornada";

export const Route = createFileRoute("/_authenticated/coordenacao")({
  validateSearch: z.object({ tipo: z.enum(["atividades"]).optional() }).catch({}),
  head: () => ({ meta: [
    { title: itemMenuCoordenacaoPorId("visao-geral").tituloAba },
    { name: "description", content: "Acompanhamento gerencial de Núcleos, Conectores, registros, aprovações e pontuação oficial." },
  ] }),
  component: () => <MeuNucleoProvider><CoordenacaoPage /></MeuNucleoProvider>,
});

const selectClass = "min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const tipoNome: Record<string, string> = {
  atividade: "Atividade ou iniciativa",
  ambiente: "Ambiente de inovação",
  suporte: "Mapeamento de suporte",
  ouvir: "Ouvir",
};
const secaoIds = ["visao-geral", "nucleos", "conectores", "atividades", "desempenho", "historico", "auditoria"];

function CoordenacaoPage() {
  const { perfil } = useMeuNucleo();
  const pathname = useLocation({ select: (location) => location.pathname });
  const hash = useLocation({ select: (location) => location.hash });
  const busca = Route.useSearch();
  const consultar = useServerFn(obterPainelCoordenacao);
  const painel = useQuery({ queryKey: ["coordenacao", "painel-operacional"], queryFn: () => consultar(), staleTime: 60_000 });
  const [nucleo, setNucleo] = useState("");
  const [conector, setConector] = useState("");
  const [tipo, setTipo] = useState(() => busca.tipo === "atividades" ? "atividade" : "");
  const [status, setStatus] = useState("");
  const [periodo, setPeriodo] = useState("365");
  const [secaoAtiva, setSecaoAtiva] = useState(() => hash.replace(/^#/, "") || "visao-geral");
  const itemAtivo = itemMenuCoordenacaoPorSecao(secaoAtiva);
  const dados = painel.data;
  const pendenciasCentral = contarPendenciasPainel(dados?.registrosRecentes ?? [], dados ? {
    ambiente: dados.progressoDisponibilidade.ambientes.disponivel,
    suporte: dados.progressoDisponibilidade.suportes.disponivel,
    ouvir: dados.progressoDisponibilidade.ouvir.disponivel,
    atividade: dados.progressoDisponibilidade.atividades.disponivel,
  } : {});
  const jornadasPendentes = dados?.producaoPorJornada.flatMap((jornada) => {
    if (jornada.id === "sem-jornada") return [];
    const disponibilidade = jornada.id === "reconhecer"
      ? dados.progressoDisponibilidade.ambientes.disponivel && dados.progressoDisponibilidade.suportes.disponivel
      : jornada.id === "ouvir"
        ? dados.progressoDisponibilidade.ouvir.disponivel
        : dados.progressoDisponibilidade.atividades.disponivel;
    return disponibilidade ? [{ id: jornada.id, nome: jornada.nome, aguardandoAnalise: jornada.aguardandoAnalise }] : [];
  }) ?? [];
  const registros = useMemo(() => {
    const limite = periodo === "todos" ? 0 : Date.now() - Number(periodo) * 86_400_000;
    return (dados?.registrosRecentes ?? []).filter((r) =>
      (!nucleo || r.nucleoId === nucleo) && (!conector || r.conectorId === conector)
      && (!tipo || r.tipo === tipo) && (!status || r.status === status)
      && (!limite || new Date(r.criadoEm).getTime() >= limite),
    );
  }, [dados, nucleo, conector, tipo, status, periodo]);

  useEffect(() => {
    if (!dados || typeof IntersectionObserver === "undefined") return;
    const observador = new IntersectionObserver((entradas) => {
      const visiveis = entradas.filter((entrada) => entrada.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      const id = visiveis[0]?.target.id;
      if (id) setSecaoAtiva(id);
    }, { rootMargin: "-18% 0px -72% 0px", threshold: 0 });
    secaoIds.forEach((id) => {
      const elemento = document.getElementById(id);
      if (elemento) observador.observe(elemento);
    });
    return () => observador.disconnect();
  }, [Boolean(dados)]);

  useEffect(() => setTipo(busca.tipo === "atividades" ? "atividade" : ""), [busca.tipo]);

  useEffect(() => {
    const id = hash.replace(/^#/, "");
    if (!id) return;
    const frame = requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  if (perfil.perfil !== "COORDENACAO" && perfil.perfil !== "ADMINISTRADOR") return <Navigate to="/jornada" replace />;
  if (pathname === "/coordenacao/ranking" || pathname.startsWith("/coordenacao/nucleo/") || pathname.startsWith("/coordenacao/conector/")) return <Outlet />;

  function exportar() {
    const linhas = [
      ["Data", "Núcleo", "Conector", "Tipo", "Registro", "Situação"],
      ...registros.map((r) => [
        r.criadoEm,
        dados?.porNucleo.find((n) => n.id === r.nucleoId)?.nome ?? "Sem Núcleo",
        dados?.porConector.find((c) => c.id === r.conectorId)?.nome ?? "Conector",
        tipoNome[r.tipo] ?? "Registro da plataforma",
        rotuloHistorico(r.tipo, r.titulo),
        rotuloSituacao(r.status),
      ]),
    ];
    const csv = linhas.map((linha) => linha.map((valor) => `"${String(valor).replaceAll('"', '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "rota-registros-oficiais.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell titulo={itemMenuCoordenacaoPorId("visao-geral").tituloPagina} subtitulo="Painel da Coordenação" mostrarPontos={false} ampla jornadaResponsiva cabecalhoCoordenacao>
      <TrilhaNavegacaoCoordenacao itemId={itemAtivo.id} />
      <div className="grid min-w-0 gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-7">
        <NavegacaoLateralCoordenacao totalPendencias={pendenciasCentral.total} parcial={pendenciasCentral.parcial || (perfil.perfil === "COORDENACAO" && perfil.nucleoId !== null)} itemAtivo={itemAtivo.id} />
        <div className="min-w-0 space-y-6 pb-20 lg:pb-0">
          <NavegacaoMovelCoordenacao totalPendencias={pendenciasCentral.total} parcial={pendenciasCentral.parcial || (perfil.perfil === "COORDENACAO" && perfil.nucleoId !== null)} itemAtivo={itemAtivo.id} />

          <section id="visao-geral" tabIndex={-1} aria-labelledby="titulo-visao-geral" className="scroll-mt-24 focus:outline-none">
            <h2 id="titulo-visao-geral" className="font-brand text-2xl font-semibold text-brand-dark">Visão geral</h2>
            <p className="mt-1 text-sm text-muted-foreground">Acompanhamento da rede, dos registros oficiais e das análises em andamento.</p>
          </section>

          <FaixaPendenciasJornada
            carregando={painel.isFetching}
            falha={painel.isError}
            total={typeof pendenciasCentral.total === "number" ? pendenciasCentral.total : undefined}
            parcial={pendenciasCentral.parcial || (perfil.perfil === "COORDENACAO" && perfil.nucleoId !== null)}
            jornadas={jornadasPendentes}
            aoTentarNovamente={() => void painel.refetch()}
          />

          <section aria-labelledby="titulo-ranking-resumo" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="titulo-ranking-resumo" className="font-brand text-xl font-semibold">Ranking</h2>
              <Link to="/coordenacao/ranking" className="tap inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Ver ranking completo</Link>
            </div>
            {painel.isPending ? <p role="status" className="panel rounded-xl p-4 text-sm text-muted-foreground">Carregando ranking…</p>
              : painel.isError ? <p role="status" className="panel rounded-xl p-4 text-sm text-muted-foreground">Falha ao carregar</p>
                : dados && [dados.progressoDisponibilidade.atividades, dados.progressoDisponibilidade.ambientes, dados.progressoDisponibilidade.suportes, dados.progressoDisponibilidade.ouvir].some((fonte) => !fonte.disponivel)
                  ? <p role="status" className="panel rounded-xl p-4 text-sm text-muted-foreground">dados indisponíveis nesta versão</p>
                  : dados ? <div className="grid gap-3 lg:grid-cols-2">
                    {[
                      { titulo: "Top 5 Núcleos", linhas: rankingNucleos(dados).slice(0, 5), tipo: "nucleo" as const },
                      { titulo: "Top 5 Conectores", linhas: rankingConectores(dados).slice(0, 5), tipo: "conector" as const },
                    ].map(({ titulo, linhas, tipo }) => <section key={titulo} aria-label={titulo} className="panel rounded-xl p-4">
                      <h3 className="font-semibold">{titulo}</h3>
                      {linhas.length ? <ol className="mt-2 divide-y divide-border">{linhas.map((linha, indice) => <li key={linha.id}><Link to={tipo === "nucleo" ? "/coordenacao/nucleo/$nucleoId" : "/coordenacao/conector/$conectorId"} params={tipo === "nucleo" ? { nucleoId: linha.id } : { conectorId: linha.id }} className="tap flex min-h-11 items-center justify-between gap-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"><span className="min-w-0 truncate"><span className="mr-2 text-muted-foreground">{indice + 1}.</span>{linha.nome}</span><span className="shrink-0 tabular-nums font-semibold">{linha.pontos.toLocaleString("pt-BR")} pts</span></Link></li>)}</ol> : <p className="mt-2 text-sm text-muted-foreground">Nenhum registro disponível.</p>}
                    </section>)}
                  </div> : null}
          </section>

          {painel.isLoading ? <p className="panel rounded-xl p-6 text-center text-sm text-muted-foreground">Consultando dados oficiais da plataforma…</p> : null}
          {painel.error ? <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{painel.error.message}</p> : null}

          {dados ? <>
            {!dados.disponibilidadeFontes.suportes.disponivel || !dados.disponibilidadeFontes.revisoesSuporte.disponivel ? (
              <div role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
                <p className="font-semibold">Parte dos dados de Mapeamento de Suporte não está disponível.</p>
                <p className="mt-1 text-muted-foreground">As demais áreas foram carregadas. Os indicadores afetados aparecem como indisponíveis, não como zero. A consulta usa as permissões atuais da Coordenação.</p>
                {!dados.disponibilidadeFontes.suportes.disponivel ? <p className="mt-2">Cadastros: {motivoIndisponibilidade(dados.disponibilidadeFontes.suportes.codigo)}</p> : null}
                {!dados.disponibilidadeFontes.revisoesSuporte.disponivel ? <p className="mt-1">Histórico de análises: {motivoIndisponibilidade(dados.disponibilidadeFontes.revisoesSuporte.codigo)}</p> : null}
              </div>
            ) : null}

            <section id="desempenho" tabIndex={-1} aria-labelledby="titulo-desempenho" className="scroll-mt-24 space-y-3 focus:outline-none">
              <h2 id="titulo-desempenho" className="font-brand text-xl font-semibold">Pontuação e desempenho</h2>
              <div className="panel rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">Evolução de registros oficiais</h3>
                    <p className="mt-1 text-sm text-muted-foreground">Contagem mensal dos registros únicos por data de criação, nos últimos 12 meses.</p>
                  </div>
                  <p className="text-xs text-muted-foreground">Consulta atualizada: {new Date().toLocaleString("pt-BR")}</p>
                </div>
                <div
                  className="mt-5 grid h-40 grid-cols-6 items-end gap-2 sm:grid-cols-12"
                  role="img"
                  aria-label={`Registros oficiais por mês: ${dados.ultimos12Meses.map((mes) => `${rotuloMes(mes.mes)} ${mes.registros}`).join(", ")}. Total ${dados.registros}; ${dados.aprovados} aprovados; ${dados.emRevisao} em revisão.`}
                >
                  {dados.ultimos12Meses.map((mes) => {
                    const maximo = Math.max(1, ...dados.ultimos12Meses.map((item) => item.registros));
                    const semRegistros = mes.registros === 0;
                    return <div key={mes.mes} className="flex h-full min-w-0 flex-col items-center justify-end gap-1">
                      <span className={`text-[10px] tabular-nums ${semRegistros ? "text-muted-foreground" : "font-semibold text-foreground"}`}>{mes.registros}</span>
                      <div className={`w-full rounded-t ${semRegistros ? "bg-muted-foreground/25" : "bg-primary"}`} style={{ height: `${Math.max(semRegistros ? 2 : 8, mes.registros / maximo * 100)}%` }} aria-hidden="true" />
                      <span className="text-[9px] lowercase text-muted-foreground">{rotuloMes(mes.mes)}</span>
                    </div>;
                  })}
                </div>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>{dados.registros.toLocaleString("pt-BR")} registros oficiais</span>
                  <span>{dados.aprovados.toLocaleString("pt-BR")} aprovados</span>
                  <span>{dados.emRevisao.toLocaleString("pt-BR")} em revisão</span>
                  <span>Último registro: {dados.ultimaAtualizacao ? new Date(dados.ultimaAtualizacao).toLocaleString("pt-BR") : "nenhum"}</span>
                </div>
              </div>
            </section>

            <section aria-labelledby="titulo-rede" className="scroll-mt-24 space-y-3">
              <h2 id="titulo-rede" className="font-brand text-xl font-semibold">Rede</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div><Indicador rotulo="Núcleos cadastrados" valor={dados.totalNucleos} detalhe={`${dados.nucleosComMovimento} com registros oficiais`} Icon={MapPinned} /></div>
                <div><Indicador rotulo="Conectores com acesso ativo" valor={dados.conectoresAtivos} detalhe={`${dados.totalConectores} contas autorizadas vinculadas`} Icon={Users} /></div>
              </div>
            </section>

            <section aria-labelledby="titulo-producao" className="space-y-3">
              <h2 id="titulo-producao" className="font-brand text-xl font-semibold">Produção por jornada</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {dados.producaoPorJornada.filter((jornada) => jornada.id !== "sem-jornada").map((jornada) => {
                  const Icon = jornada.id === "reconhecer" ? MapPinned : jornada.id === "ouvir" ? Users : jornada.id === "traduzir" ? FileText : Workflow;
                  const composicao = [
                    { rotulo: "Atividades", total: jornada.composicao.atividade },
                    { rotulo: "Ambientes", total: jornada.composicao.ambiente },
                    { rotulo: "Suporte", total: jornada.composicao.suporte },
                    { rotulo: "Entrevistas do Ouvir", total: jornada.composicao.ouvir },
                  ].filter(({ total }) => total > 0).map(({ rotulo, total }) => `${rotulo} ${total}`).join(" · ");
                  return <article key={jornada.id} className="panel min-w-0 rounded-2xl p-4 sm:p-5">
                    <h3 className="flex min-h-11 items-center gap-2 font-semibold"><Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />{jornada.nome}</h3>
                    <p className="mt-2 text-3xl font-semibold tabular-nums">{jornada.total.toLocaleString("pt-BR")}</p>
                    <p className="text-sm text-muted-foreground">registros oficiais</p>
                    <div className="mt-4 flex min-h-11 flex-wrap items-center gap-2">
                      {jornada.aguardandoAnalise > 0 ? <span className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold whitespace-nowrap" style={{ color: "#7A5300", backgroundColor: "#FDF0CC" }}><Clock3 className="h-4 w-4" aria-hidden="true" />{jornada.aguardandoAnalise} aguardando análise</span> : null}
                      <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-secondary px-3 text-sm font-medium whitespace-nowrap"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{jornada.aprovados} aprovados</span>
                    </div>
                    <p className="mt-3 min-h-10 text-xs leading-relaxed text-muted-foreground">{composicao || "Sem registros por tipo nesta jornada."}</p>
                  </article>;
                })}
              </div>
              {(() => {
                const semJornada = dados.producaoPorJornada.find((jornada) => jornada.id === "sem-jornada");
                if (!semJornada) return null;
                const composicao = [
                  { rotulo: "Atividades", total: semJornada.composicao.atividade },
                  { rotulo: "Ambientes", total: semJornada.composicao.ambiente },
                  { rotulo: "Suporte", total: semJornada.composicao.suporte },
                  { rotulo: "Entrevistas do Ouvir", total: semJornada.composicao.ouvir },
                ].filter(({ total }) => total > 0).map(({ rotulo, total }) => `${rotulo} ${total}`).join(" · ");
                return <div className="panel flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed p-4" aria-label="Registros sem jornada definida">
                  <CircleDashed className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="font-semibold">Sem jornada definida</span>
                  <span className="text-sm text-muted-foreground">{semJornada.total} registro(s)</span>
                  {composicao ? <span className="text-xs text-muted-foreground">{composicao}</span> : null}
                </div>;
              })()}
            </section>

            <section className="space-y-3">
              <h2 className="font-brand text-xl font-semibold">Resultados</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Indicador rotulo="Registros aguardando análise" valor={dados.aguardandoAnalise} detalhe="Atividades, ambientes, suporte e Ouvir" Icon={Clock3} />
                <Indicador rotulo="Pontuação oficial acumulada" valor={`${dados.pontuacaoOficial.toLocaleString("pt-BR")} pts`} detalhe="Soma de registros oficiais aprovados conforme o XP por registro" Icon={BarChart3} />
              </div>
            </section>

            <section id="nucleos" tabIndex={-1} aria-labelledby="titulo-nucleos" className="scroll-mt-24 space-y-3 focus:outline-none">
              <div>
              <h2 id="titulo-nucleos" className="font-brand text-xl font-semibold">Núcleos</h2>
                <h3 className="mt-1 text-sm font-semibold">Monitoramento dos Núcleos</h3>
                <p className="mt-1 text-sm text-muted-foreground">Cada cadastro conta uma vez para o território, mesmo quando realizado em dupla.</p>
              </div>
              <TabelaResponsiva
                rotulo="Monitoramento dos Núcleos"
                linhas={dados.porNucleo}
                chave={(n) => n.id}
                vazia={<p className="p-4 text-sm text-muted-foreground">Nenhum Núcleo foi retornado pelas fontes disponíveis.</p>}
                colunas={[
                  { id: "nucleo", rotulo: "Núcleo", render: (n) => n.nome },
                  { id: "conectores", rotulo: "Conectores ativos", alinhamento: "direita", render: (n) => n.conectoresAtivos },
                  { id: "registros", rotulo: "Registros oficiais", alinhamento: "direita", render: (n) => n.registros },
                  { id: "pendencias", rotulo: "Pendências", alinhamento: "direita", render: (n) => n.pendentes },
                  { id: "aprovados", rotulo: "Aprovados", alinhamento: "direita", render: (n) => n.aprovados },
                  { id: "pontos", rotulo: "Pontuação", alinhamento: "direita", render: (n) => `${n.pontuacaoOficial.toLocaleString("pt-BR")} pts` },
                  { id: "situacao", rotulo: "Situação", render: (n) => <SeloSituacaoNucleo situacao={situacaoNucleo(n.registros, n.pendentes, n.aprovados)} /> },
                  { id: "acesso", rotulo: "Acesso", render: (n) => <div className="flex flex-col items-start"><Link className="tap inline-flex min-h-11 items-center whitespace-nowrap text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" to="/coordenacao/nucleo/$nucleoId" params={{ nucleoId: n.id }}>Ver progresso</Link><Link className="tap inline-flex min-h-11 items-center whitespace-nowrap text-xs text-muted-foreground underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" to="/territorio/$nucleoId" params={{ nucleoId: n.id }}>Perfil territorial</Link></div> },
                ]}
              />
            </section>

            <section id="conectores" tabIndex={-1} aria-labelledby="titulo-conectores" className="scroll-mt-24 space-y-3 focus:outline-none">
              <div>
                <h2 id="titulo-conectores" className="font-brand text-xl font-semibold">Conectores</h2>
                <h3 className="mt-1 text-sm font-semibold">Acompanhamento dos Conectores</h3>
                <p className="mt-1 text-sm text-muted-foreground">A produção registra autoria; participações em dupla aparecem em coluna separada. “Sem registro” descreve somente o histórico consultado.</p>
              </div>
              <TabelaResponsiva
                rotulo="Acompanhamento dos Conectores"
                linhas={dados.porConector}
                chave={(c) => c.id}
                vazia={<p className="p-4 text-sm text-muted-foreground">Nenhum Conector oficial vinculado foi retornado.</p>}
                colunas={[
                  { id: "conector", rotulo: "Conector", render: (c) => c.nome },
                  { id: "nucleo", rotulo: "Núcleo", render: (c) => dados.porNucleo.find((n) => n.id === c.nucleoId)?.nome ?? "Sem Núcleo" },
                  { id: "acesso", rotulo: "Acesso", render: (c) => <SeloSituacao texto={c.ativo ? "Ativo" : "Inativo"} tom={c.ativo ? "aprovado" : "neutro"} /> },
                  { id: "registros", rotulo: "Registros realizados", alinhamento: "direita", render: (c) => c.registrosRealizados },
                  { id: "duplas", rotulo: "Participações em dupla", alinhamento: "direita", render: (c) => c.participacoesEmDupla },
                  { id: "pontos", rotulo: "Pontuação individual", alinhamento: "direita", render: (c) => `${c.pontuacaoOficial.toLocaleString("pt-BR")} pts` },
                  { id: "ultima", rotulo: "Última movimentação", render: (c) => c.ultimaMovimentacao ? new Date(c.ultimaMovimentacao).toLocaleDateString("pt-BR") : "Sem registro" },
                  { id: "detalhes", rotulo: "Detalhes", render: (c) => <div className="flex flex-col items-start"><Link className="tap inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" to="/coordenacao/conector/$conectorId" params={{ conectorId: c.id }}>Ver progresso</Link><button type="button" className="tap inline-flex min-h-11 items-center text-xs text-muted-foreground underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={() => { setConector(c.id); document.getElementById("historico")?.scrollIntoView({ behavior: "smooth" }); }}>Ver histórico</button></div> },
                ]}
              />
            </section>

            <section id="historico" tabIndex={-1} aria-labelledby="titulo-historico" className="scroll-mt-24 space-y-3 focus:outline-none">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div><h2 id="titulo-historico" className="font-brand text-xl font-semibold">Histórico recente</h2><p className="mt-1 text-sm text-muted-foreground">Histórico operacional de registros oficiais, com filtros por período, Núcleo, Conector, tipo e situação.</p></div>
                <button type="button" onClick={exportar} className="tap inline-flex min-h-11 items-center gap-2 rounded-lg border border-input px-3 text-sm font-semibold hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><FileText className="h-4 w-4" aria-hidden="true" />Exportar CSV</button>
              </div>
              <section id="atividades" tabIndex={-1} aria-labelledby="titulo-atividades" className="space-y-3 focus:outline-none">
              <div><h2 id="titulo-atividades" className="font-brand text-lg font-semibold">Atividades e iniciativas</h2><p className="text-sm text-muted-foreground">Histórico operacional com o filtro de atividades selecionado.</p></div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
                <select aria-label="Filtrar período" className={selectClass} value={periodo} onChange={(e) => setPeriodo(e.target.value)}><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="365">Últimos 12 meses</option><option value="todos">Todo o período</option></select>
                <select aria-label="Filtrar Núcleo" className={selectClass} value={nucleo} onChange={(e) => setNucleo(e.target.value)}><option value="">Todos os Núcleos</option>{dados.porNucleo.map((n) => <option key={n.id} value={n.id}>{n.nome}</option>)}</select>
                <select aria-label="Filtrar Conector" className={selectClass} value={conector} onChange={(e) => setConector(e.target.value)}><option value="">Todos os Conectores</option>{dados.porConector.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
                <select aria-label="Filtrar tipo de registro" className={selectClass} value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos os tipos</option>{Object.entries(tipoNome).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select>
                <select aria-label="Filtrar situação" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todas as situações</option><option value="rascunho">Rascunho</option><option value="em_validacao">Em validação</option><option value="enviada">Em validação</option><option value="pendente_validacao">Em validação</option><option value="aprovada">Aprovada</option><option value="aprovado">Aprovada</option><option value="ajustes_solicitados">Ajustes solicitados</option><option value="rejeitada">Rejeitada</option></select>
              </div>
              <p className="text-xs text-muted-foreground">{registros.length.toLocaleString("pt-BR")} registro(s) encontrados.</p>
              <ul className="panel divide-y divide-border rounded-2xl">{registros.slice(0, 100).map((r) => <li key={`${r.tipo}:${r.id}`} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
                <div className="min-w-0"><p className="truncate text-sm font-semibold">{rotuloHistorico(r.tipo, r.titulo)}</p><p className="mt-1 text-xs text-muted-foreground">{tipoNome[r.tipo] ?? "Registro da plataforma"} · {dados.porNucleo.find((n) => n.id === r.nucleoId)?.nome ?? "Sem Núcleo"} · {dados.porConector.find((c) => c.id === r.conectorId)?.nome ?? "Conector"}</p></div>
                <time className="text-xs text-muted-foreground">{new Date(r.criadoEm).toLocaleString("pt-BR")}</time>
                <SeloStatus status={r.status} />
              </li>)}</ul>
              {registros.length > 100 ? <p className="text-xs text-muted-foreground">A lista apresenta os 100 registros mais recentes do resultado; a exportação inclui todos os registros filtrados.</p> : null}
              {!registros.length ? <p className="panel rounded-xl p-5 text-sm text-muted-foreground">Nenhum registro oficial corresponde aos filtros selecionados.</p> : null}
              </section>
            </section>

            <section id="auditoria" tabIndex={-1} aria-labelledby="titulo-auditoria" className="scroll-mt-24 space-y-3 focus:outline-none">
              <div><h2 id="titulo-auditoria" className="font-brand text-xl font-semibold">Histórico de análises</h2><p className="mt-1 text-sm text-muted-foreground">Decisões registradas para Ambientes, Suporte e Ouvir, com responsável e justificativa. O histórico original permanece preservado.</p></div>
              {!dados.disponibilidadeFontes.revisoesSuporte.disponivel ? <p role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">O histórico de análises de Suporte está indisponível; as decisões das demais fontes continuam listadas abaixo.</p> : null}
              {dados.auditoria.length ? <ul className="panel divide-y divide-border rounded-2xl">{dados.auditoria.map((item, index) => <li key={`${item.tipo}-${item.data}-${index}`} className="grid gap-2 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <div className="min-w-0"><p className="text-sm font-semibold">{rotuloHistorico(item.tipo.toLocaleLowerCase("pt-BR"), item.registro)}</p><p className="mt-1 text-xs text-muted-foreground">{item.tipo} · {dados.porNucleo.find((n) => n.id === item.nucleoId)?.nome ?? "Sem Núcleo"} · analisado por {item.responsavel}</p></div>
                <div><SeloStatus status={item.decisao} /><p className="mt-2 text-xs text-muted-foreground">{item.justificativa || "Sem justificativa registrada."}</p></div>
                <time className="text-xs text-muted-foreground">{new Date(item.data).toLocaleString("pt-BR")}</time>
              </li>)}</ul> : <p className="panel rounded-xl p-5 text-sm text-muted-foreground">Ainda não há decisões oficiais registradas nas fontes disponíveis.</p>}
              <p className="text-xs text-muted-foreground">Atividades e iniciativas não possuem trilha de revisão consultável nesta área; as revisões de ambientes, suporte e Ouvir são carregadas das tabelas de histórico correspondentes.</p>
            </section>

            <details className="panel rounded-2xl p-5">
              <summary className="tap min-h-11 cursor-pointer list-none font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Como ler estes números</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Os totais vêm de autorizações, perfis, atividades, mapeamentos, entrevistas e lançamentos existentes. Registros marcados como teste ou demonstrativos e a conta Conector Teste são excluídos. Pontuação é somada do histórico oficial; a produção territorial conta cada registro uma única vez. “Ativo” corresponde ao status de autorização e perfil da plataforma, não a uma verificação de sessão recente.</p>
            </details>
          </> : null}
        </div>
      </div>
    </AppShell>
  );
}

function Indicador({ rotulo, valor, detalhe, Icon }: { rotulo: string; valor: string | number; detalhe: string; Icon: typeof Users }) {
  const zero = typeof valor === "number" && tomDoNumero(valor) === "zero";
  return <article className="panel h-full min-w-0 rounded-2xl p-4">
    <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-muted-foreground">{rotulo}</p><Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /></div>
    <p className={`mt-2 text-2xl tabular-nums ${zero ? "font-medium text-muted-foreground" : "font-semibold text-foreground"}`}>{valor}</p>
    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detalhe}</p>
  </article>;
}

function NumeroTabela({ valor, sufixo = "" }: { valor: number; sufixo?: string }) {
  const zero = tomDoNumero(valor) === "zero";
  return <td className={`px-4 py-3 text-right tabular-nums ${zero ? "text-muted-foreground" : "font-semibold text-foreground"}`}>{valor.toLocaleString("pt-BR")}{sufixo}</td>;
}

type TomStatus = "pendente" | "aprovado" | "ajustes" | "neutro" | "andamento";
function SeloSituacao({ texto, tom }: { texto: string; tom: TomStatus }) {
  const Icon = tom === "pendente" ? Clock3 : tom === "aprovado" ? CheckCircle2 : tom === "ajustes" ? RotateCcw : tom === "andamento" ? Activity : CircleDashed;
  const classe = tom === "pendente" ? "painel-status--pendente" : tom === "aprovado" ? "painel-status--aprovado" : tom === "ajustes" ? "painel-status--ajustes" : tom === "andamento" ? "painel-status--andamento" : "painel-status--neutro";
  return <span className={`painel-status ${classe}`}><Icon className="h-3.5 w-3.5" aria-hidden="true" />{texto}</span>;
}

function SeloSituacaoNucleo({ situacao }: { situacao: ReturnType<typeof situacaoNucleo> }) {
  const config = {
    "sem-registros": { texto: "Sem registros", cor: "#55505F", fundo: "#ECEAF0", Icon: CircleDashed },
    "aguardando-analise": { texto: "Aguardando análise", cor: "#7A5300", fundo: "#FDF0CC", Icon: Clock3 },
    "em-elaboracao": { texto: "Em elaboração", cor: "#463868", fundo: "#ECE8F4", Icon: Activity },
    "tudo-analisado": { texto: "Tudo analisado", cor: "#1F6B45", fundo: "#DDF3E6", Icon: CheckCircle2 },
  }[situacao];
  const { Icon } = config;
  return <span className="painel-status whitespace-nowrap" style={{ color: config.cor, backgroundColor: config.fundo }}><Icon className="h-3.5 w-3.5" aria-hidden="true" />{config.texto}</span>;
}

function SeloStatus({ status }: { status: string }) {
  const label = rotuloSituacao(status);
  const tom: TomStatus = ["em_validacao", "enviada", "pendente_validacao"].includes(status) ? "pendente"
      : ["aprovada", "aprovado", "concluida"].includes(status) ? "aprovado"
      : status === "ajustes_solicitados" ? "ajustes"
          : status === "em_andamento" ? "andamento"
        : status === "rascunho" || status === "rejeitada" || label === "Situação registrada" ? "neutro" : "andamento";
  return <SeloSituacao texto={label} tom={tom} />;
}

function motivoIndisponibilidade(codigo?: string) {
  if (codigo === "42501") return "o banco negou a leitura para a sessão atual (código 42501).";
  if (codigo === "42P01" || codigo === "PGRST205") return `a tabela não está disponível no esquema acessível (código da fonte: ${codigo}).`;
  if (codigo === "42703" || codigo === "PGRST204") return `uma coluna esperada não está disponível (código da fonte: ${codigo}).`;
  return codigo ? `a consulta falhou (código da fonte: ${codigo}).` : "a consulta falhou sem código informado.";
}
