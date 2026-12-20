import { useMemo, useState } from "react";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { ConsultarEvidenciasFotograficas } from "@/components/jornada/EvidenciasFotograficas";
import { RevisaoSuportes } from "@/components/jornada/RevisaoSuportes";
import { DetalhesParticipantesAtividade } from "@/components/jornada/ParticipantesAtividade";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { tiposAmbiente } from "@/data/mapeamentoAmbiente";
import {
  listarMapeamentosPendentes,
  listarAtividadesPendentesCentral,
  revisarMapeamentoAmbiente,
  souCoordenacaoOuAdministrador,
} from "@/lib/admin.functions";
import { ConteudoRespostas } from "@/components/jornada/ConteudoRespostasMapeamento";
import { RevisaoEntrevistasOuvir } from "@/components/jornada/RevisaoEntrevistasOuvir";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { listarPendentesOuvir } from "@/lib/ouvir.functions";
import { supabase } from "@/integrations/supabase/client";
import { mensagemAmigavelCentral } from "@/data/centralAprovacoes";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { itemMenuCoordenacaoPorId } from "@/data/navegacaoCoordenacao";
import { TrilhaNavegacaoCoordenacao } from "@/components/coordenacao/NavegacaoCoordenacao";
import { ehPendenteAprovacao, classificarRegistroAprovacao, contarPorJornada, contarRegistrosDoTipoAprovacao, jornadasAprovacao, nomeJornadaAprovacao, opcoesTipoAprovacao, mensagemVaziaTipoAprovacao, rotuloOpcaoTipoAprovacao, valorTipoAprovacaoDoRegistro, apresentacaoSituacaoAprovacao, diasDesdeEnvio, ordenarPorEnvioMaisAntigo, rotuloTipoRegistroAprovacao, tituloRegistroAprovacao, classesAbasCentral, type OpcaoTipoAprovacao, type RegistroAprovacao } from "@/data/centralAprovacoes.jornadas";
import { nomeMovimento, ordemMovimentos } from "@/data/movimentos";
import { missaoTerritorialMap } from "@/data/missoes.config";
import { RevisaoAtividade } from "@/components/coordenacao/RevisaoAtividade";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { TabelaResponsiva } from "@/components/coordenacao/TabelaResponsiva";

export const Route = createFileRoute("/_authenticated/admin-mapeamentos")({
  validateSearch: z.object({ aba: z.enum(["todas", "reconhecer", "ouvir", "traduzir", "articular", "sem-jornada", "ambientes", "suporte", "atividades"]).catch("todas") }),
  head: () => ({
    meta: [
      { title: itemMenuCoordenacaoPorId("central-aprovacoes").tituloAba },
      {
        name: "description",
        content: "Revisão de Ambientes, Suporte e entrevistas do Ouvir enviados pelos Conectores.",
      },
    ],
  }),
  component: RevisaoMapeamentosPage,
});

function RevisaoMapeamentosPage() {
  const verificar = useServerFn(souCoordenacaoOuAdministrador);
  const permissao = useQuery({
    queryKey: ["mapeamentos", "pode-revisar"],
    queryFn: () => verificar(),
  });
  if (permissao.isLoading)
    return (
      <AppShell titulo={itemMenuCoordenacaoPorId("central-aprovacoes").tituloPagina} mostrarPontos={false} cabecalhoCoordenacao voltarSomenteMobile rotaPaiVoltar="/coordenacao">
        <p className="py-12 text-center text-sm text-muted-foreground">Verificando permissões…</p>
      </AppShell>
    );
  if (!permissao.data?.podeRevisar) return <Navigate to="/jornada" replace />;
  return <MeuNucleoProvider><CentralAprovacoes podeRevisarSuporte={permissao.data.podeRevisarSuporte} /></MeuNucleoProvider>;
}

type RevisaoItem = Awaited<ReturnType<typeof listarMapeamentosPendentes>>["mapeamentos"][number];

function CentralAprovacoes({ podeRevisarSuporte }: { podeRevisarSuporte: boolean }) {
  const { perfil } = useMeuNucleo();
  const apenasSeuNucleo = perfil.perfil === "COORDENACAO" && perfil.nucleoId !== null;
  const { aba: abaUrl } = Route.useSearch();
  const aba: string = abaUrl === "ambientes" || abaUrl === "suporte" ? "reconhecer" : abaUrl === "atividades" ? "todas" : abaUrl;
  const navigate = useNavigate({ from: Route.fullPath });
  const listar = useServerFn(listarMapeamentosPendentes);
  const listarOuvir = useServerFn(listarPendentesOuvir);
  const listarAtividades = useServerFn(listarAtividadesPendentesCentral);
  const [tipoFiltro, setTipoFiltro] = useState("todos");
  const [selecionado, setSelecionado] = useState<RegistroAprovacao | null>(null);
  const fonteAmbientes = useQuery({ queryKey: ["mapeamentos", "pendentes"], queryFn: () => listar(), retry: false });
  const fonteSuporte = useQuery({ queryKey: ["suportes", "revisao"], queryFn: async () => {
    const { data, error } = await supabase.from("mapeamentos_suportes").select("*").eq("status", "em_validacao").order("enviado_em", { ascending: true });
    if (error) throw error;
    return data;
  }, retry: false, enabled: podeRevisarSuporte });
  const fonteOuvir = useQuery({ queryKey: ["entrevistas-ouvir", "pendentes"], queryFn: () => listarOuvir(), retry: false });
  // Reutiliza a leitura já existente do painel, que seleciona somente metadados da atividade, incluindo missao_id.
  const fonteAtividades = useQuery({ queryKey: ["coordenacao", "central-aprovacoes", "atividades"], queryFn: () => listarAtividades(), retry: false });
  const nomesNucleos = new Map((fonteAtividades.data?.porNucleo ?? []).map((item) => [item.id, item.nome]));
  const nomesConectores = new Map((fonteAtividades.data?.porConector ?? []).map((item) => [item.id, item.nome]));
  const registros = useMemo(() => {
    const itens: RegistroAprovacao[] = [];
    for (const item of fonteAmbientes.data?.mapeamentos ?? []) if (ehPendenteAprovacao(item.status)) itens.push(classificarRegistroAprovacao({
      id: item.id, tipo: "ambiente", titulo: item.nome ?? "Ambiente sem título", status: item.status, nucleoId: item.nucleo_id, conectorId: item.conector_id, enviadoEm: item.submitted_at ?? item.created_at,
    }));
    for (const item of fonteSuporte.data ?? []) if (ehPendenteAprovacao(item.status)) itens.push(classificarRegistroAprovacao({
      id: item.id, tipo: "suporte", titulo: item.tipo ?? "Mapeamento de suporte", status: item.status, nucleoId: item.nucleo_id, conectorId: item.conector_id, enviadoEm: item.enviado_em ?? item.criado_em,
    }));
    for (const item of fonteOuvir.data ?? []) if (ehPendenteAprovacao(item.status)) itens.push(classificarRegistroAprovacao({
      id: item.id, tipo: "ouvir", titulo: item.instrumento, status: item.status, nucleoId: item.nucleo_id, conectorId: item.conector_id, enviadoEm: item.resposta.enviado_em ?? item.criado_em,
    }));
    for (const item of fonteAtividades.data?.atividadesPendentes ?? []) itens.push(classificarRegistroAprovacao({
      id: item.id, tipo: "atividade", missaoId: item.missao_id, titulo: item.titulo, status: item.status, nucleoId: item.nucleo_id, conectorId: item.conector_id, enviadoEm: item.created_at,
      formaRealizacao: item.forma_realizacao, participantesIdentificacao: item.participantes_identificacao,
    }));
    return ordenarPorEnvioMaisAntigo(itens);
  }, [fonteAmbientes.data, fonteSuporte.data, fonteOuvir.data, fonteAtividades.data]);
  const contagens = contarPorJornada(registros);
  const fontesComFalha = (jornada: string) => jornada === "reconhecer" ? [fonteAmbientes.isError, !podeRevisarSuporte || fonteSuporte.isError]
    : jornada === "ouvir" ? [fonteOuvir.isError]
      : jornada === "todas" ? [fonteAmbientes.isError, !podeRevisarSuporte || fonteSuporte.isError, fonteOuvir.isError, fonteAtividades.isError]
        : [fonteAtividades.isError];
  const falhaFonte = (jornada: string) => fontesComFalha(jornada).some(Boolean);
  const carregandoAba = (jornada: string) => jornada === "reconhecer" ? fonteAmbientes.isLoading || (podeRevisarSuporte && fonteSuporte.isLoading)
    : jornada === "ouvir" ? fonteOuvir.isLoading
      : jornada === "todas" ? fonteAmbientes.isLoading || fonteOuvir.isLoading || fonteAtividades.isLoading || (podeRevisarSuporte && fonteSuporte.isLoading)
        : fonteAtividades.isLoading;
  const resumoParcial = fonteAmbientes.isError || !podeRevisarSuporte || fonteSuporte.isError || fonteOuvir.isError || fonteAtividades.isError || apenasSeuNucleo;
  const todasCarregadas = Boolean(fonteAmbientes.data && fonteOuvir.data && fonteAtividades.data && (fonteSuporte.data || !podeRevisarSuporte));
  const totalConhecido = registros.length;
  const atualizarAba = (value: string) => { setTipoFiltro("todos"); setSelecionado(null); void navigate({ search: { aba: value as typeof abaUrl }, replace: false }); };
  const itensAba = jornadasAprovacao.filter((item) => item.id !== "sem-jornada" || contagens["sem-jornada"] > 0);
  const registrosDaAba = registros.filter((r) => aba === "todas" || r.jornada === aba);
  const movimentosFiltro = ordemMovimentos.filter((movimento) => aba === "todas" || aba === movimento);
  const opcoesDaAba = opcoesTipoAprovacao.filter((opcao) => movimentosFiltro.includes(opcao.movimento));
  const tipoFiltroValido = tipoFiltro === "todos" || opcoesDaAba.some((opcao) => opcao.valor === tipoFiltro);
  const tipoFiltroEfetivo = tipoFiltroValido ? tipoFiltro : "todos";
  const opcaoSelecionada = opcoesDaAba.find((opcao) => opcao.valor === tipoFiltroEfetivo);
  const registrosVisiveis = registrosDaAba.filter((registro) => tipoFiltroEfetivo === "todos" || valorTipoAprovacaoDoRegistro(registro) === tipoFiltroEfetivo);
  const contarOpcao = (opcao: OpcaoTipoAprovacao): number | undefined => {
    const carregada = opcao.fonte === "ambientes" ? !fonteAmbientes.isFetching && !fonteAmbientes.isError && fonteAmbientes.data !== undefined
      : opcao.fonte === "suportes" ? podeRevisarSuporte && !fonteSuporte.isFetching && !fonteSuporte.isError && fonteSuporte.data !== undefined
        : opcao.fonte === "ouvir" ? !fonteOuvir.isFetching && !fonteOuvir.isError && fonteOuvir.data !== undefined
          : !fonteAtividades.isFetching && !fonteAtividades.isError && fonteAtividades.data !== undefined;
    return carregada ? contarRegistrosDoTipoAprovacao(registros, opcao) : undefined;
  };

  const abas = (
    <Tabs value={aba} onValueChange={atualizarAba} className="space-y-5">
      <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <TabsList role="tablist" aria-label="Filas da Central de aprovações" className={classesAbasCentral}>
        {itensAba.map(({ id, nome }) => {
          const falhas = fontesComFalha(id).filter(Boolean).length;
          const fontes = fontesComFalha(id).length;
          const badge = carregandoAba(id) ? "—" : id === "todas"
            ? todasCarregadas && !resumoParcial ? totalConhecido : `${totalConhecido} conhecidos · parcial`
            : id === "ouvir" && apenasSeuNucleo && falhas === 0 ? `${contagens[id]} · apenas seu Núcleo`
              : falhas === 0 ? contagens[id]
              : falhas === fontes ? "Indisponível"
                : `${contagens[id]} conhecidos · parcial`;
          return <TabsTrigger key={id} value={id} className="min-h-11 w-full min-w-0 justify-center px-1 text-xs md:w-auto md:px-3 md:text-sm">{nome}<Badge variant="secondary" className={`ml-2 ${contagens[id] > 0 ? "border border-amber-700 bg-[#FDF0CC] text-[#7A5300]" : "border border-[#D8D5DD] bg-[#ECEAF0] text-[#55505F]"}`}>{badge}</Badge></TabsTrigger>;
        })}
      </TabsList>
      <label className="flex min-h-11 flex-wrap items-center gap-2 text-sm font-medium md:justify-end">Filtrar por tipo
        <select className="min-h-11 w-full rounded-md border border-border bg-background px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:w-auto md:min-w-64" value={tipoFiltroEfetivo} onChange={(e) => setTipoFiltro(e.target.value)}>
          <option value="todos">Todos os tipos</option>
          {movimentosFiltro.map((movimento) => <optgroup key={movimento} label={nomeMovimento[movimento]}>
            {opcoesDaAba.filter((opcao) => opcao.movimento === movimento).map((opcao) => <option key={opcao.valor} value={opcao.valor}>{rotuloOpcaoTipoAprovacao(opcao, contarOpcao(opcao))}</option>)}
          </optgroup>)}
        </select>
      </label>
      </div>
      {(aba === "todas" ? [{ id: "todas" as const, nome: "Todas", descricao: "" }] : itensAba.filter((item) => item.id === aba)).map(({ id, nome, descricao }) => <TabsContent key={id} value={id} className="space-y-5">
        {id !== "todas" ? <header><h2 className="font-brand-condensed text-2xl font-semibold">{nome}</h2><p className="mt-1 text-sm text-muted-foreground">{descricao}</p></header> : null}
        {falhaFonte(id) ? <ErroFila nome={nome} fontes={[
          ...(id === "todas" || id === "reconhecer" ? [{ query: fonteAmbientes, nome: "Ambientes" }, { query: fonteSuporte, nome: "Suporte", forceError: !podeRevisarSuporte, retry: podeRevisarSuporte }] : []),
          ...(id === "todas" || id === "ouvir" ? [{ query: fonteOuvir, nome: "Ouvir" }] : []),
          ...(id === "todas" || id === "traduzir" || id === "articular" || id === "sem-jornada" ? [{ query: fonteAtividades, nome: "Atividades" }] : []),
        ]} /> : null}
        {id === "reconhecer" && !podeRevisarSuporte ? <FilaRestrita nome="Suporte" /> : null}
        <TabelaResponsiva
          rotulo="Registros da Central de aprovações"
          linhas={registrosVisiveis}
          chave={(r) => `${r.tipo}:${r.id}`}
          vazia={<EstadoVazioFila aba={aba} tipo={opcaoSelecionada} />}
          mostrarEstadoVazio={!carregandoAba(id) && !falhaFonte(id)}
          colunas={[
            { id: "registro", rotulo: "Registro", render: (r) => <><span className="font-medium">{textoRegistro(r)}</span>{r.tipo !== "ouvir" && r.titulo && rotuloTipoRegistro(r) ? <span className="block text-xs text-muted-foreground">{rotuloTipoRegistro(r)}</span> : null}</> },
            { id: "jornada", rotulo: "Jornada", render: (r) => <SeloJornada jornada={r.jornada} /> },
            { id: "pessoas", rotulo: "Conector / Núcleo", render: (r) => <><span className="block font-medium">{nomesConectores.get(r.conectorId) ?? "Conector"}</span><span className="block text-xs text-muted-foreground">{r.nucleoId ? nomesNucleos.get(r.nucleoId) ?? "Núcleo não identificado" : "Sem Núcleo"}</span></> },
            { id: "enviado", rotulo: "Enviado", render: (r) => <>{formatarData(r.enviadoEm)}<span className="block text-xs text-muted-foreground">{textoDiasDesde(r.enviadoEm)}</span></> },
            { id: "situacao", rotulo: "Situação", render: (r) => <SeloSituacao status={r.status} /> },
            { id: "revisar", rotulo: "Revisar", render: (r) => <Button className="min-h-11 w-full" onClick={() => setSelecionado(r)}>Revisar</Button> },
          ]}
        />        {carregandoAba(id) ? <p role="status" className="panel rounded-lg p-5 text-sm">Carregando filas desta jornada…</p> : null}
        {selecionado && (aba === "todas" || selecionado.jornada === aba) ? <section className="space-y-3 border-t pt-5"><h3 className="font-semibold">{rotuloTipoRegistro(selecionado)}</h3>{selecionado.tipo === "ambiente" ? <FilaAmbientes consulta={fonteAmbientes} registroId={selecionado.id} onReviewed={() => setSelecionado(null)} /> : null}{selecionado.tipo === "suporte" ? <RevisaoSuportes registroId={selecionado.id} onReviewed={() => setSelecionado(null)} /> : null}{selecionado.tipo === "ouvir" ? <FilaOuvir consulta={fonteOuvir} registroId={selecionado.id} onReviewed={() => setSelecionado(null)} /> : null}{selecionado.tipo === "atividade" ? <RevisaoAtividade registro={selecionado} onReviewed={() => setSelecionado(null)} /> : null}</section> : null}
      </TabsContent>)}
    </Tabs>
  );

  return <AppShell titulo="Central de aprovações" subtitulo="Filas independentes de análise" mostrarPontos={false} ampla jornadaResponsiva voltarSomenteMobile rotaPaiVoltar="/coordenacao" cabecalhoCoordenacao>
    <div className="space-y-5">
      <TrilhaNavegacaoCoordenacao itemId="central-aprovacoes" />
      {resumoParcial || apenasSeuNucleo ? <p className="text-sm text-muted-foreground">Contagem parcial{apenasSeuNucleo ? ": a fila Ouvir disponível para este perfil considera apenas seu Núcleo." : ": uma ou mais fontes estão indisponíveis ou não acessíveis para este perfil."}</p> : null}
      {abas}
    </div>
  </AppShell>;
}

const rotuloTipoRegistro = (registro: RegistroAprovacao) => rotuloTipoRegistroAprovacao(registro);
const textoRegistro = (registro: RegistroAprovacao) => tituloRegistroAprovacao(registro);
const rotuloSituacaoRegistro = (status: string) => apresentacaoSituacaoAprovacao(status);
const formatarData = (data: string) => { const valor = new Date(data); return Number.isNaN(valor.getTime()) ? "—" : new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(valor); };
const textoDiasDesde = (data: string) => { const dias = diasDesdeEnvio(data); return dias === null ? "Data indisponível" : dias === 0 ? "há menos de 1 dia" : `há ${dias} ${dias === 1 ? "dia" : "dias"}`; };

function SeloSituacao({ status }: { status: string }) {
  const situacao = rotuloSituacaoRegistro(status);
  const cor = situacao.estilo === "aprovado" ? "border-[#1F6B45] bg-[#DDF3E6] text-[#1F6B45]" : situacao.estilo === "ajustes" ? "border-[#6B3D67] bg-[#F4E8F2] text-[#5B3157]" : "border-[#7A5300] bg-[#FDF0CC] text-[#7A5300]";
  return <Badge className={`whitespace-nowrap ${cor}`}>{situacao.rotulo}</Badge>;
}

function SeloJornada({ jornada }: { jornada: RegistroAprovacao["jornada"] }) {
  return <Badge variant="outline" className="whitespace-nowrap border-[#6A5B85] bg-[#F0EDF5] text-[#463868]">{nomeJornadaAprovacao(jornada)}</Badge>;
}

function EstadoVazioFila({ aba, tipo }: { aba: string; tipo?: OpcaoTipoAprovacao | undefined }) {
  const mensagem = tipo
    ? mensagemVaziaTipoAprovacao(tipo)
    : aba === "reconhecer" ? "Nenhum mapeamento de ambientes ou de suporte aguardando análise."
      : aba === "ouvir" ? "Nenhuma entrevista aguardando análise."
        : aba === "traduzir" ? "Nenhum mapeamento de oportunidades ou de lacunas aguardando análise."
          : aba === "articular" ? "Nenhuma articulação realizada aguardando análise."
            : aba === "sem-jornada" ? "Nenhuma atividade sem jornada definida aguardando análise."
              : "Nenhum registro aguardando análise.";
  return <div className="panel space-y-2 rounded-lg p-5 text-sm text-muted-foreground"><p className="font-medium text-foreground">{mensagem}</p><p>Os registros chegam a esta fila quando o Conector envia o formulário para análise.</p></div>;
}

function ErroFila({ nome, fontes }: { nome: string; fontes: { query: { isError: boolean; refetch: () => unknown }; nome: string; forceError?: boolean; retry?: boolean }[] }) {
  const falhas = fontes.filter(({ query, forceError }) => forceError || query.isError);
  return <div role="alert" className="panel space-y-2 rounded-lg p-4 text-sm"><p>Não foi possível carregar {falhas.map((f) => f.nome).join(", ") || nome} nesta fila. As demais jornadas continuam disponíveis.</p><div className="flex flex-wrap gap-2">{falhas.filter(({ retry }) => retry !== false).map(({ query, nome: fonte }) => <Button key={fonte} variant="outline" className="min-h-11" onClick={() => void query.refetch()}>Tentar novamente: {fonte}</Button>)}</div></div>;
}


function FilaRestrita({ nome }: { nome: string }) {
  return <section className="panel rounded-lg p-5 text-sm">A fila de {nome} não está disponível para este perfil.</section>;
}

function AtividadesEmBreve() {
  return <section className="panel rounded-lg p-6"><h2 className="font-semibold">Revisão de Atividades</h2><p className="mt-2 text-sm text-muted-foreground">Em breve.</p></section>;
}

type ConsultaOuvir = UseQueryResult<Awaited<ReturnType<typeof listarPendentesOuvir>>, Error>;
type ConsultaAmbientes = UseQueryResult<Awaited<ReturnType<typeof listarMapeamentosPendentes>>, Error>;

function FilaOuvir({ consulta, registroId, onReviewed }: { consulta: ConsultaOuvir; registroId?: string | undefined; onReviewed?: (() => void) | undefined }) {
  return <section className="space-y-4">
    {consulta.isLoading ? <p role="status" className="panel rounded-lg p-5">Carregando entrevistas…</p> : null}
    {consulta.isError ? <div role="alert" className="panel space-y-3 rounded-lg p-5"><p>{mensagemAmigavelCentral(consulta.error instanceof Error ? consulta.error.message : undefined)}</p><Button variant="outline" onClick={() => void consulta.refetch()}>Tentar novamente</Button></div> : null}
    {consulta.data && !consulta.isError ? <RevisaoEntrevistasOuvir registroId={registroId} onReviewed={onReviewed} /> : null}
  </section>;
}

function FilaAmbientes({ consulta, registroId, onReviewed }: { consulta: ConsultaAmbientes; registroId?: string | undefined; onReviewed?: () => void }) {
  const revisar = useServerFn(revisarMapeamentoAmbiente);
  const cache = useQueryClient();
  const [comentarios, setComentarios] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmacao, setConfirmacao] = useState<{ item: RevisaoItem; aprovar: boolean } | null>(null);

  async function decidir(item: RevisaoItem, aprovar: boolean) {
    setAviso(null);
    const comentario = comentarios[item.id]?.trim() ?? "";
    if (!aprovar && !comentario) {
      setAviso("Informe os ajustes solicitados antes de devolver o cadastro.");
      return;
    }
    setOcupado(item.id);
    try {
      await revisar({ data: { id: item.id, aprovar, comentario } });
      setAviso(
        aprovar
          ? `Ambiente aprovado. Os ${missaoTerritorialMap["exp-ambiente"]?.pontuacao ?? ""} pontos foram concedidos uma única vez.`
          : "Ajustes solicitados. O histórico de revisão foi preservado.",
      );
      await cache.invalidateQueries({ queryKey: ["mapeamentos", "pendentes"] });
      onReviewed?.();
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "Não foi possível registrar a decisão.");
    } finally {
      setOcupado(null);
    }
  }

  return (
    <section className="space-y-5" aria-labelledby="titulo-ambientes-revisao">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Reconhecer
            </p>
            <h2 id="titulo-ambientes-revisao" className="mt-1 font-brand-condensed text-2xl font-semibold">
              Mapeamento de ambientes
            </h2>
          </div>
        </div>

        {aviso ? (
          <p role="status" className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
            {aviso}
          </p>
        ) : null}
        {consulta.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Carregando envios…</p>
        ) : null}
        {consulta.error ? (
          <div role="alert" className="space-y-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <p>{mensagemAmigavelCentral(consulta.error.message)}</p>
            <Button type="button" variant="outline" onClick={() => void consulta.refetch()}>Tentar novamente</Button>
          </div>
        ) : null}
        {!consulta.isLoading && !consulta.error && !consulta.data?.mapeamentos.length ? (
          <p className="panel rounded-lg p-5 text-sm text-muted-foreground">
            Nenhum Mapeamento de ambientes aguardando análise. Os registros aparecem aqui quando o Conector envia o formulário.
          </p>
        ) : null}

        <ul className="space-y-4">
          {consulta.data?.mapeamentos.filter((item) => !registroId || item.id === registroId).map((item) => (
            <li key={item.id} className="panel min-w-0 space-y-4 rounded-lg p-4 sm:p-6">
              <header className="border-b border-border/60 pb-3">
                <h3 className="break-words text-lg font-semibold">{item.nome}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.municipio} ·{" "}
                  {tiposAmbiente.find((tipo) => tipo.value === item.tipo)?.label ?? item.tipo}
                </p>
                {item.possivel_duplicado ? (
                  <p className="mt-2 rounded-md border border-amber-400/40 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Possível duplicidade: outro registro tem o mesmo nome, município e tipo.
                    Verifique antes da aprovação.
                  </p>
                ) : null}
              </header>

              <ConteudoRespostas resposta={item.resposta} tipo={item.tipo} />
              <DetalhesParticipantesAtividade forma={item.forma_realizacao} identificacao={item.participantes_identificacao} />
              <ConsultarEvidenciasFotograficas ids={item.evidencias_ids ?? []} />

              <div className="space-y-2 border-t border-border/60 pt-4">
                <label htmlFor={`comentario-${item.id}`} className="text-sm font-medium">
                  Comentário da Coordenação
                </label>
                <Textarea
                  id={`comentario-${item.id}`}
                  value={comentarios[item.id] ?? ""}
                  onChange={(event) =>
                    setComentarios((atual) => ({ ...atual, [item.id]: event.target.value }))
                  }
                  maxLength={2000}
                  placeholder="Necessário para solicitar ajustes."
                  className="min-h-24"
                />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={ocupado === item.id}
                    onClick={() => setConfirmacao({ item, aprovar: false })}
                    className="min-h-11"
                  >
                    Solicitar ajustes
                  </Button>
                  <Button
                    type="button"
                    disabled={ocupado === item.id}
                    onClick={() => setConfirmacao({ item, aprovar: true })}
                    className="min-h-11"
                  >
                    Aprovar e conceder {missaoTerritorialMap["exp-ambiente"]?.pontuacao ?? ""} pontos
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <AlertDialog open={Boolean(confirmacao)} onOpenChange={(open) => { if (!open && !ocupado) setConfirmacao(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirmacao?.aprovar ? "Confirmar aprovação" : "Confirmar solicitação de ajustes"}</AlertDialogTitle><AlertDialogDescription>{confirmacao?.aprovar ? `A aprovação concede ${missaoTerritorialMap["exp-ambiente"]?.pontuacao ?? ""} pontos por registro. Confirmar?` : "O comentário informado será enviado ao Conector. Confirmar solicitação de ajustes?"}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Voltar</AlertDialogCancel><AlertDialogAction disabled={Boolean(ocupado)} onClick={(event) => { event.preventDefault(); if (confirmacao) void decidir(confirmacao.item, confirmacao.aprovar).then(() => { if (confirmacao.aprovar || comentarios[confirmacao.item.id]?.trim()) setConfirmacao(null); }); }}>{ocupado ? "Salvando…" : "Confirmar"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </section>
  );
}
