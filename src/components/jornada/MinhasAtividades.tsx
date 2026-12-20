import { ClipboardList } from "lucide-react";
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
import type { StatusAtividade } from "@/types";

type Filtro = "todas" | Extract<StatusAtividade, "em_validacao" | "aprovada" | "ajustes_solicitados">;

const filtros: { id: Filtro; rotulo: string }[] = [
  { id: "todas", rotulo: "Todas" },
  { id: "em_validacao", rotulo: "Em validação" },
  { id: "aprovada", rotulo: "Aprovadas" },
  { id: "ajustes_solicitados", rotulo: "Ajustes solicitados" },
];

/** "O que eu já fiz" — histórico do trabalho real registrado pelo Conector. */
export function MinhasAtividades() {
  const { atividades, atividadesCompartilhadas, perfil } = useMeuNucleo();
  const { abrir } = useRegistroAtividade();
  const carregarParticipacoes = useServerFn(listarMinhasParticipacoesOuvir);
  const consultaParticipacoes = useQuery({
    queryKey: ["participacoes-ouvir", perfil.userId],
    queryFn: () => carregarParticipacoes(),
    staleTime: 60_000,
  });
  const minhasAtividades = [
    ...atividades.filter((atividade) => atividade.conectorId === perfil.userId),
    ...atividadesCompartilhadas.filter((atividade) => atividade.conectorId !== perfil.userId),
  ].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [canceladas, setCanceladas] = useState<Set<string>>(() => new Set());
  const [avisoCancelamento, setAvisoCancelamento] = useState<string | null>(null);
  const atividadesAtuais = minhasAtividades.filter((atividade) => !canceladas.has(atividade.id));
  const atividadesVisiveis = filtro === "todas" ? atividadesAtuais : atividadesAtuais.filter((a) => a.status === filtro);
  const participacoes = consultaParticipacoes.data ?? [];
  const participacoesVisiveis = participacoes.filter((item) => filtro === "todas"
    || (filtro === "aprovada" && item.situacao === "aprovada")
    || (filtro === "em_validacao" && item.situacao === "pendente_validacao"));
  const itensVisiveis = [
    ...atividadesVisiveis.map((atividade) => ({ tipo: "atividade" as const, data: atividade.criadoEm, atividade })),
    ...participacoesVisiveis.map((participacao) => ({ tipo: "participacao" as const, data: participacao.data, participacao })),
  ].sort((a, b) => Date.parse(b.data) - Date.parse(a.data));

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
      {consultaParticipacoes.isPending ? <p role="status" className="text-sm text-muted-foreground">Carregando participações…</p> : null}
      {consultaParticipacoes.isError ? <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">Não foi possível carregar as participações. <Button type="button" variant="link" className="min-h-11 px-1" onClick={() => void consultaParticipacoes.refetch()}>Tentar novamente</Button></p> : null}

      <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:flex sm:flex-wrap" aria-label="Filtrar atividades por status">
        {filtros.map((item) => (
          <Button
            key={item.id}
            type="button"
            variant={filtro === item.id ? "default" : "outline"}
            size="sm"
            aria-pressed={filtro === item.id}
            onClick={() => setFiltro(item.id)}
            className="h-auto min-w-0 whitespace-normal rounded-full px-3 py-2 text-center leading-tight"
          >
            {item.rotulo}
          </Button>
        ))}
      </div>

      {minhasAtividades.length === 0 && participacoes.length === 0 && !consultaParticipacoes.isPending && !consultaParticipacoes.isError ? (
        <div className="panel topo-lines rounded-lg border-dashed px-5 py-8 text-center sm:px-8 sm:py-10">
          <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-lilac/15 text-primary">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="font-display text-sm font-semibold">Nenhuma atividade registrada ainda</p>
          <p className="mx-auto mt-1.5 max-w-md text-[0.78rem] leading-relaxed text-muted-foreground">
            Registre suas atividades e acompanhe a situação de cada cadastro.
          </p>
        </div>
      ) : itensVisiveis.length === 0 && !consultaParticipacoes.isPending && !consultaParticipacoes.isError ? (
        <div className="panel rounded-lg border-dashed p-5 text-center text-sm text-muted-foreground">
          Nenhuma atividade encontrada neste status.
        </div>
      ) : itensVisiveis.length > 0 ? (
        <div className="panel min-w-0 overflow-hidden rounded-lg">
          <div className="hidden grid-cols-[6rem_9rem_minmax(10rem,1fr)_8rem_8rem_minmax(10rem,1fr)] gap-3 border-b border-border/60 bg-surface/60 px-4 py-2.5 text-[0.64rem] font-semibold uppercase tracking-wide text-muted-foreground lg:grid">
            <span>Data</span><span>Tipo</span><span>Título</span><span>Município</span><span>Status</span><span>Missão relacionada</span>
          </div>
          <ul className="min-w-0 divide-y divide-border/50">
          {itensVisiveis.map((item) => {
            if (item.tipo === "participacao") {
              const data = new Date(item.participacao.data).toLocaleDateString("pt-BR");
              const instrumento = {
                gestores_publicos: "Gestores Públicos",
                setor_produtivo: "Setor Produtivo",
                instituicoes_pesquisa_inovacao: "Instituições de Pesquisa e Inovação",
                inovadores: "Inovadores",
              }[item.participacao.instrumento];
              const descricao = item.participacao.situacao === "aprovada"
                ? `Entrevista com ${instrumento}, cadastrada por ${item.participacao.autor_nome} · +${item.participacao.pontos} XP · ${data}`
                : `Entrevista com ${instrumento}, cadastrada por ${item.participacao.autor_nome} · aguardando validação da Coordenação · ${data}`;
              return <li key={`participacao-ouvir:${item.participacao.entrevista_id}`} className="min-w-0 p-4">
                <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-[0.68rem] font-medium text-muted-foreground">Participação</span>
                <p className="mt-2 break-words text-sm">{descricao}</p>
              </li>;
            }
            const a = item.atividade;
            const tipo = tipoAtividadeMap[a.tipoId];
            const missao = a.missoesRelacionadas.map((id) => missaoTerritorialMap[id]).find(Boolean);
            const tipoInterno = Boolean(a.missaoId && missoesComTipoAtividadeInterno.has(a.missaoId));
            const missaoArticulacao = missaoTerritorialMap[missaoArticulacoesRealizadasId];
            // Autor e participantes gravados nas colunas oficiais recebem o mesmo XP; pesquisadores só em dados_especificos não pontuam.
            const participaDaAtividade = a.conectorId === perfil.userId || a.conectorParticipanteId === perfil.userId || Boolean(a.participantesAdicionaisIds?.includes(perfil.userId));
            const pontosArticulacaoAprovada = missaoArticulacao?.pontuacaoOficial && participaDaAtividade && a.tipoId === "articulacoes_realizadas" && a.missaoId === missaoArticulacoesRealizadasId && a.status === "aprovada"
              ? missaoArticulacao.pontuacao
              : undefined;
            return (
              <li key={a.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3 p-4 lg:grid-cols-[6rem_9rem_minmax(10rem,1fr)_8rem_8rem_minmax(10rem,1fr)] lg:items-center">
                  <div className="min-w-0 lg:contents">
                    <p className="text-[0.68rem] text-muted-foreground lg:text-xs">
                      {a.data ? new Date(`${a.data}T12:00:00`).toLocaleDateString("pt-BR") : "—"}
                    </p>
                    <p className="mt-1 text-[0.72rem] text-muted-foreground lg:mt-0">
                      {!tipoInterno ? <>{tipo?.icone} {tipo?.rotulo}{tipo?.legado ? <span className="ml-1 font-semibold text-muted-foreground">· Legado</span> : null}</> : null}
                    </p>
                    <h4 className="mt-1 font-display text-sm font-semibold [overflow-wrap:anywhere] lg:mt-0">
                      {a.titulo}
                    </h4>
                    <p className="mt-1 text-[0.72rem] text-muted-foreground lg:mt-0">{a.municipio || "—"}</p>
                  </div>
                  {pontosArticulacaoAprovada ? <div className="flex h-fit shrink-0 flex-col items-end gap-1 lg:items-start">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[0.64rem] font-semibold ${estiloStatusAtividade[a.status]}`}>
                      {statusAtividadeLabel[a.status]}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700">+{pontosArticulacaoAprovada} XP</span>
                  </div> : <span
                    className={`h-fit shrink-0 rounded-full border px-2.5 py-0.5 text-[0.64rem] font-semibold ${estiloStatusAtividade[a.status]}`}
                  >
                    {statusAtividadeLabel[a.status]}
                  </span>}
                  <p className="col-span-2 text-[0.72rem] text-muted-foreground [overflow-wrap:anywhere] lg:col-span-1">
                    {missao ? `${missao.icone} ${missao.titulo}` : "—"}
                  </p>
                  {(a.status === "rascunho" || a.status === "ajustes_solicitados") && a.conectorId === perfil.userId && (perfil.perfil !== "CONECTOR" || (Boolean(a.missaoId) && a.tipoId !== "relatorio")) ? (
                    <div className="col-span-full flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => abrir({ rascunho: a })}>{a.status === "rascunho" ? "Continuar rascunho" : "Corrigir e reenviar"}</Button>
                      {a.status === "rascunho" ? <CancelarRascunho tipo="atividade" registroId={a.id} aoConcluir={(limpezaCompleta) => {
                        setCanceladas((atuais) => new Set(atuais).add(a.id));
                        setAvisoCancelamento(limpezaCompleta ? "Rascunho cancelado." : "Rascunho cancelado; a remoção de arquivos associados continua pendente e será tentada novamente.");
                      }} /> : null}
                    </div>
                  ) : <ConsultarEvidenciasFotograficas ids={a.evidenciasIds ?? []} />}
                  <details className="col-span-full min-w-0 space-y-2 text-sm">
                    <summary className="cursor-pointer font-medium text-primary">Detalhes da atividade</summary>
                    <DetalhesParticipantesAtividade forma={a.formaRealizacao} identificacao={a.participantesIdentificacao} />
                    <p className="whitespace-pre-wrap break-words">{a.descricao}</p>
                    <RespostasMapeamentoOportunidadesLacunas atividade={a} />
                    <RespostasArticulacao atividade={a} />
                    {a.local ? <p className="break-words"><strong>Local:</strong> {a.local}</p> : null}
                    {a.resultados ? <p className="whitespace-pre-wrap break-words"><strong>Resultados:</strong> {a.resultados}</p> : null}
                    {a.observacoes ? <p className="whitespace-pre-wrap break-words"><strong>Observações:</strong> {a.observacoes}</p> : null}
                  </details>
              </li>
            );
          })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
