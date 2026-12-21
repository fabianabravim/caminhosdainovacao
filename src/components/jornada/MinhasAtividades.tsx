import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ClipboardList } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  estiloStatusAtividade,
  missoesComTipoAtividadeInterno,
  statusAtividadeLabel,
  tipoAtividadeMap,
} from "@/data/atividades.config";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { missaoTerritorialMap } from "@/data/missoes.config";
import { missaoArticulacoesRealizadasId } from "@/data/articulacoesRealizadas";
import { useRegistroAtividade } from "@/components/jornada/registroAtividadeBase";
import { ConsultarEvidenciasFotograficas } from "@/components/jornada/EvidenciasFotograficas";
import { CancelarRascunho } from "@/components/jornada/CancelarRascunho";
import { DetalhesParticipantesAtividade } from "@/components/jornada/ParticipantesAtividade";
import { Button } from "@/components/ui/button";
import { RespostasMapeamentoOportunidadesLacunas } from "@/components/jornada/FormularioMapeamentoOportunidadesLacunas";
import { RespostasArticulacao } from "@/components/jornada/FormularioArticulacoesRealizadas";
import { listarMinhasParticipacoesOuvir } from "@/lib/ouvir.functions";
import { useEntrevistasOuvirAtuacao } from "@/hooks/use-atuacao-conector";
import { cn } from "@/lib/utils";
import {
  consolidarAtividadesDaJornada,
  itensDoFiltro,
  missaoRelacionadaDoItem,
  rotulosFiltroJornada,
  type EntrevistaJornada,
  type FiltroJornada,
  type ItemJornada,
  type SituacaoItemJornada,
} from "@/data/atividadesDaJornada";

type Filtro = FiltroJornada;

const rotuloSituacao: Record<SituacaoItemJornada, string> = {
  rascunho: statusAtividadeLabel.rascunho,
  em_validacao: statusAtividadeLabel.em_validacao,
  aprovada: statusAtividadeLabel.aprovada,
  ajustes_solicitados: statusAtividadeLabel.ajustes_solicitados,
};

/**
 * Colunas da tabela no desktop (lg+). Cabeçalho e linhas usam esta MESMA constante para nunca
 * divergirem; abaixo de lg cada linha volta a ser um cartão empilhado.
 */
export const GRADE_COLUNAS_ATIVIDADES = "lg:grid-cols-[5.75rem_8.5rem_minmax(0,1.6fr)_7rem_8rem_minmax(0,1.2fr)_9rem]";

export const COLUNAS_ATIVIDADES = [
  { id: "data", rotulo: "Data" },
  { id: "tipo", rotulo: "Tipo" },
  { id: "titulo", rotulo: "Título" },
  { id: "municipio", rotulo: "Município" },
  { id: "status", rotulo: "Status" },
  { id: "missao", rotulo: "Missão relacionada" },
  { id: "acoes", rotulo: "Ações", oculto: true },
] as const;

type ColunaAtividade = (typeof COLUNAS_ATIVIDADES)[number]["id"];

function formatarData(valor?: string | null) {
  if (!valor) return "—";
  const data = new Date(/^\d{4}-\d{2}-\d{2}$/.test(valor) ? `${valor}T12:00:00` : valor);
  return Number.isNaN(data.getTime()) ? "—" : data.toLocaleDateString("pt-BR");
}

/** Posição de cada célula: no cartão (mobile) o status fica no alto à direita; no desktop, cada uma na sua coluna. */
const posicaoCelula: Record<ColunaAtividade, string> = {
  data: "col-start-1 text-[0.68rem] text-muted-foreground lg:col-start-auto lg:text-xs",
  tipo: "col-start-1 text-[0.72rem] text-muted-foreground lg:col-start-auto",
  titulo: "col-start-1 lg:col-start-auto",
  municipio: "col-start-1 text-[0.72rem] text-muted-foreground lg:col-start-auto lg:text-xs",
  status: "col-start-2 row-start-1 row-span-4 self-start lg:col-start-auto lg:row-start-auto lg:row-span-1 lg:self-center",
  missao: "col-span-full text-[0.72rem] text-muted-foreground lg:col-span-1",
  acoes: "col-span-full empty:hidden lg:col-span-1 lg:empty:block",
};

/** Rótulo pequeno só no cartão (abaixo de lg), onde não há cabeçalho de colunas. */
const rotuloNoCartao: Partial<Record<ColunaAtividade, string>> = { municipio: "Município", missao: "Missão" };

function Celula({ coluna, children }: { coluna: ColunaAtividade; children?: ReactNode }) {
  const rotulo = rotuloNoCartao[coluna];
  return (
    <div role="cell" data-coluna={coluna} className={cn("min-w-0", posicaoCelula[coluna])}>
      {rotulo ? <span className="mr-1 font-semibold lg:hidden">{rotulo}:</span> : null}
      {children}
    </div>
  );
}

function SeloSituacao({ classe, rotulo }: { classe: string; rotulo: string }) {
  return <span className={`inline-flex h-fit shrink-0 rounded-full border px-2.5 py-0.5 text-[0.64rem] font-semibold ${classe}`}>{rotulo}</span>;
}

function CelulaMissao({ item }: { item: ItemJornada }) {
  const { rota, missao } = missaoRelacionadaDoItem(item);
  return (
    <Celula coluna="missao">
      {rota || missao ? (
        <span className="[overflow-wrap:anywhere]">
          {rota ? <span className="font-medium text-foreground">{rota}</span> : null}
          {rota && missao ? <span aria-hidden="true"> · </span> : null}
          {missao ? <span>{missao}</span> : null}
        </span>
      ) : <span>—</span>}
    </Celula>
  );
}

const classeLinha = cn("grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 p-4 lg:items-center lg:gap-y-2", GRADE_COLUNAS_ATIVIDADES);
const classeTitulo = "font-display text-sm font-semibold [overflow-wrap:anywhere] lg:line-clamp-2";
const classeBotaoAcao = "h-auto min-h-11 w-full whitespace-normal py-2 text-center sm:w-auto lg:w-full";

/** "O que eu já fiz" — histórico do trabalho real registrado pelo Conector. */
export function MinhasAtividades() {
  const { atividades, atividadesCompartilhadas, perfil, mapeamentosAmbienteDoAutor = [], mapeamentosSuporteDoAutor = [] } = useMeuNucleo();
  const { consulta: consultaOuvir, excluirTudo } = useEntrevistasOuvirAtuacao();
  const { abrir } = useRegistroAtividade();
  const carregarParticipacoes = useServerFn(listarMinhasParticipacoesOuvir);
  const consultaParticipacoes = useQuery({
    queryKey: ["participacoes-ouvir", perfil.userId],
    queryFn: () => carregarParticipacoes(),
    staleTime: 60_000,
  });
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [canceladas, setCanceladas] = useState<Set<string>>(() => new Set());
  const [avisoCancelamento, setAvisoCancelamento] = useState<string | null>(null);
  const todosItens = consolidarAtividadesDaJornada({
    autorId: perfil.userId,
    excluirRegistrosDoAutor: excluirTudo,
    atividades: atividades.filter((atividade) => !canceladas.has(atividade.id)),
    compartilhadas: atividadesCompartilhadas,
    ambientes: mapeamentosAmbienteDoAutor,
    suportes: mapeamentosSuporteDoAutor,
    entrevistas: (consultaOuvir.data ?? []) as unknown as EntrevistaJornada[],
    participacoesOuvir: consultaParticipacoes.data ?? [],
  });
  const itensVisiveis = itensDoFiltro(todosItens, filtro);
  const carregando = consultaParticipacoes.isPending || (!excluirTudo && consultaOuvir.isPending);
  const vazioDoFiltro = rotulosFiltroJornada.find(({ id }) => id === filtro)?.vazio ?? "Nenhum registro encontrado.";

  /** Ambientes, Suporte e Ouvir próprios: a retomada fica na página do tipo (não há id na rota). */
  const linhaDeArea = (item: ItemJornada) => {
    const destino = item.destino;
    return (
      <li key={item.id} role="row" data-fonte-item={item.fonte} className={classeLinha}>
        <Celula coluna="data">{formatarData(item.data)}</Celula>
        <Celula coluna="tipo"><span data-rotulo-fonte>{item.rotuloFonte}</span></Celula>
        <Celula coluna="titulo"><h4 className={classeTitulo} title={item.titulo}>{item.titulo}</h4></Celula>
        <Celula coluna="municipio"><span>{item.municipio || "—"}</span></Celula>
        <Celula coluna="status"><SeloSituacao classe={estiloStatusAtividade[item.situacao]} rotulo={rotuloSituacao[item.situacao]} /></Celula>
        <CelulaMissao item={item} />
        <Celula coluna="acoes">{destino.tipo === "area" ? (
          <Button asChild size="sm" variant="outline" className={classeBotaoAcao}>
            {destino.rota === "/ouvir"
              ? <Link to="/ouvir" search={{ instrumento: destino.instrumento }}>{destino.rotulo} <ArrowRight aria-hidden="true" /></Link>
              : <Link to={destino.rota}>{destino.rotulo} <ArrowRight aria-hidden="true" /></Link>}
          </Button>
        ) : null}</Celula>
      </li>
    );
  };

  /** Participação no Ouvir: só informação (sem ação de abrir); o XP aparece uma vez, junto da situação. */
  const linhaDeParticipacao = (item: ItemJornada) => {
    const participacao = item.participacao!;
    return (
      <li key={item.id} role="row" data-fonte-item="participacao_ouvir" className={classeLinha}>
        <Celula coluna="data">{formatarData(participacao.data)}</Celula>
        <Celula coluna="tipo"><span data-rotulo-fonte>{item.rotuloFonte}</span></Celula>
        <Celula coluna="titulo"><h4 className={classeTitulo} title={item.titulo}>{item.titulo}</h4></Celula>
        <Celula coluna="municipio"><span>{item.municipio || "—"}</span></Celula>
        <Celula coluna="status">
          <div className="flex flex-col items-end gap-1 lg:items-start">
            <SeloSituacao classe={estiloStatusAtividade[item.situacao]} rotulo={rotuloSituacao[item.situacao]} />
            {participacao.situacao === "aprovada" ? <span className="text-xs font-semibold text-emerald-700">+{participacao.pontos} XP</span> : null}
          </div>
        </Celula>
        <CelulaMissao item={item} />
        <Celula coluna="acoes" />
      </li>
    );
  };

  const linhaDeAtividade = (item: ItemJornada) => {
    const a = item.atividade;
    if (!a) return null;
    const tipo = tipoAtividadeMap[a.tipoId];
    const tipoInterno = Boolean(a.missaoId && missoesComTipoAtividadeInterno.has(a.missaoId));
    const missaoArticulacao = missaoTerritorialMap[missaoArticulacoesRealizadasId];
    // Autor e participantes gravados nas colunas oficiais recebem o mesmo XP; pesquisadores só em dados_especificos não pontuam.
    const participaDaAtividade = a.conectorId === perfil.userId || a.conectorParticipanteId === perfil.userId || Boolean(a.participantesAdicionaisIds?.includes(perfil.userId));
    const pontosArticulacaoAprovada = missaoArticulacao?.pontuacaoOficial && participaDaAtividade && a.tipoId === "articulacoes_realizadas" && a.missaoId === missaoArticulacoesRealizadasId && a.status === "aprovada"
      ? missaoArticulacao.pontuacao
      : undefined;
    const podeRetomar = (a.status === "rascunho" || a.status === "ajustes_solicitados") && a.conectorId === perfil.userId && (perfil.perfil !== "CONECTOR" || (Boolean(a.missaoId) && a.tipoId !== "relatorio"));
    return (
      <li key={item.id} role="row" data-fonte-item="atividade" className={classeLinha}>
        <Celula coluna="data">{formatarData(a.data)}</Celula>
        <Celula coluna="tipo">
          <span data-rotulo-fonte>{item.rotuloFonte}</span>
          {!tipoInterno && tipo ? <span className="block">{tipo.icone} {tipo.rotulo}{tipo.legado ? <span className="ml-1 font-semibold text-muted-foreground">· Legado</span> : null}</span> : null}
        </Celula>
        <Celula coluna="titulo"><h4 className={classeTitulo} title={a.titulo}>{a.titulo}</h4></Celula>
        <Celula coluna="municipio"><span>{a.municipio || "—"}</span></Celula>
        <Celula coluna="status">
          {pontosArticulacaoAprovada ? (
            <div className="flex flex-col items-end gap-1 lg:items-start">
              <SeloSituacao classe={estiloStatusAtividade[a.status]} rotulo={statusAtividadeLabel[a.status]} />
              <span className="text-xs font-semibold text-emerald-700">+{pontosArticulacaoAprovada} XP</span>
            </div>
          ) : <SeloSituacao classe={estiloStatusAtividade[a.status]} rotulo={statusAtividadeLabel[a.status]} />}
        </Celula>
        <CelulaMissao item={item} />
        <Celula coluna="acoes">{podeRetomar ? (
          <div className="flex flex-wrap gap-2 lg:flex-col">
            <Button type="button" size="sm" variant="outline" className={classeBotaoAcao} onClick={() => abrir({ rascunho: a })}>{a.status === "rascunho" ? "Continuar rascunho" : "Corrigir e reenviar"}</Button>
            {a.status === "rascunho" ? <CancelarRascunho tipo="atividade" registroId={a.id} aoConcluir={(limpezaCompleta) => {
              setCanceladas((atuais) => new Set(atuais).add(a.id));
              setAvisoCancelamento(limpezaCompleta ? "Rascunho cancelado." : "Rascunho cancelado; a remoção de arquivos associados continua pendente e será tentada novamente.");
            }} /> : null}
          </div>
        ) : null}</Celula>
        <div role="cell" aria-colspan={COLUNAS_ATIVIDADES.length} data-coluna="detalhes" className="col-span-full min-w-0 space-y-2">
          {!podeRetomar ? <ConsultarEvidenciasFotograficas ids={a.evidenciasIds ?? []} /> : null}
          <details className="min-w-0 space-y-2 text-sm">
            <summary className="cursor-pointer font-medium text-primary">Detalhes da atividade</summary>
            <DetalhesParticipantesAtividade forma={a.formaRealizacao} identificacao={a.participantesIdentificacao} />
            <p className="whitespace-pre-wrap break-words">{a.descricao}</p>
            <RespostasMapeamentoOportunidadesLacunas atividade={a} />
            <RespostasArticulacao atividade={a} />
            {a.local ? <p className="break-words"><strong>Local:</strong> {a.local}</p> : null}
            {a.resultados ? <p className="whitespace-pre-wrap break-words"><strong>Resultados:</strong> {a.resultados}</p> : null}
            {a.observacoes ? <p className="whitespace-pre-wrap break-words"><strong>Observações:</strong> {a.observacoes}</p> : null}
          </details>
        </div>
      </li>
    );
  };

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-primary">Trabalho no território</p>
          <h3 className="mt-1 text-xl font-semibold">Minhas atividades</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Registre e acompanhe as ações realizadas no território.
          </p>
        </div>
      </div>
      {avisoCancelamento ? <p role="status" className="text-sm text-muted-foreground">{avisoCancelamento}</p> : null}
      {carregando ? <p role="status" className="text-sm text-muted-foreground">{consultaParticipacoes.isPending ? "Carregando participações…" : "Carregando entrevistas do Ouvir…"}</p> : null}
      {!excluirTudo && consultaOuvir.isError ? <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">Não foi possível carregar as entrevistas do Ouvir. <Button type="button" variant="link" className="min-h-11 px-1" onClick={() => void consultaOuvir.refetch()}>Tentar novamente</Button></p> : null}
      {consultaParticipacoes.isError ? <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">Não foi possível carregar as participações. <Button type="button" variant="link" className="min-h-11 px-1" onClick={() => void consultaParticipacoes.refetch()}>Tentar novamente</Button></p> : null}

      <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:flex sm:flex-wrap" aria-label="Filtrar atividades por status">
        {rotulosFiltroJornada.map((item) => (
          <Button
            key={item.id}
            type="button"
            variant={filtro === item.id ? "default" : "outline"}
            size="sm"
            aria-pressed={filtro === item.id}
            onClick={() => setFiltro(item.id)}
            className="h-auto min-h-11 min-w-0 whitespace-normal rounded-full px-3 py-2 text-center leading-tight"
          >
            {item.rotulo}
          </Button>
        ))}
      </div>

      {todosItens.length === 0 && !carregando && !consultaParticipacoes.isError ? (
        <div className="panel topo-lines rounded-lg border-dashed px-5 py-8 text-center sm:px-8 sm:py-10">
          <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-lilac/15 text-primary">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="font-display text-sm font-semibold">Nenhuma atividade registrada ainda</p>
          <p className="mx-auto mt-1.5 max-w-md text-[0.78rem] leading-relaxed text-muted-foreground">
            Registre suas atividades e acompanhe a situação de cada cadastro.
          </p>
        </div>
      ) : itensVisiveis.length === 0 && !carregando ? (
        <div role="status" className="panel rounded-lg border-dashed p-5 text-center text-sm text-muted-foreground">
          {vazioDoFiltro}
        </div>
      ) : itensVisiveis.length > 0 ? (
        <div role="table" aria-label="Minhas atividades" className="panel min-w-0 overflow-hidden rounded-lg">
          <div role="rowgroup" className="hidden lg:block">
            <div role="row" data-cabecalho-atividades className={cn("grid gap-x-3 border-b border-border/60 bg-surface/60 px-4 py-2.5 text-[0.64rem] font-semibold uppercase tracking-wide text-muted-foreground", GRADE_COLUNAS_ATIVIDADES)}>
              {COLUNAS_ATIVIDADES.map((coluna) => (
                <span key={coluna.id} role="columnheader" data-coluna={coluna.id} className={"oculto" in coluna ? "sr-only" : undefined}>{coluna.rotulo}</span>
              ))}
            </div>
          </div>
          <ul role="rowgroup" className="min-w-0 divide-y divide-border/50">
            {itensVisiveis.map((item) => {
              if (item.fonte === "ambiente" || item.fonte === "suporte" || item.fonte === "ouvir") return linhaDeArea(item);
              if (item.participacao) return linhaDeParticipacao(item);
              return linhaDeAtividade(item);
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
