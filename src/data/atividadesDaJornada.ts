import { missaoArticulacoesRealizadasId } from "@/data/articulacoesRealizadas";
import { situacaoAtividade, situacaoRegistro, type SituacaoAtuacao } from "@/data/atuacaoConector";
import { instrumentosOuvir, type InstrumentoOuvirId } from "@/data/instrumentosOuvir";
import { missaoMapeamentoLacunasId, missaoMapeamentoOportunidadesId } from "@/data/mapeamentoOportunidadesLacunas";
import { campoMunicipioOuvir } from "@/data/municipiosNucleo";
import { missaoTerritorialMap } from "@/data/missoes.config";
import { movimentoDaMissao, nomeMovimento } from "@/data/movimentos";
import { MISSAO_POR_TIPO_RESULTADO } from "@/data/resultadosNucleos";
import type { AtividadeRegistrada, RegistroJornada } from "@/types";

/**
 * Lista unificada da aba "Atividades" da Jornada: atividades (próprias e compartilhadas),
 * Ambientes, Suporte e entrevistas próprias do OUVIR, além das participações no OUVIR.
 * Função pura: só reúne dados que o contexto e as consultas existentes já carregam.
 */
export type FonteItemJornada = "atividade" | "ambiente" | "suporte" | "ouvir" | "participacao_ouvir";

/** Situação usada pelos filtros; "rascunho" só existe para atividades próprias. */
export type SituacaoItemJornada = "rascunho" | "em_validacao" | "aprovada" | "ajustes_solicitados";
export type FiltroJornada = "todas" | Exclude<SituacaoItemJornada, "rascunho">;

export type DestinoItemJornada =
  /** Retomada no modal de registro já existente (o próprio modal leva Lacunas/Articulações às suas páginas). */
  | { tipo: "modal"; rota?: "/mapeamento-lacunas" | "/articulacoes-realizadas"; id?: string }
  /** Página do tipo, sem abrir um registro específico (não há parâmetro de id). */
  | { tipo: "area"; rotulo: string; rota: "/mapeamento-ambiente" | "/mapeamento-suporte" }
  | { tipo: "area"; rotulo: string; rota: "/ouvir"; instrumento: InstrumentoOuvirId }
  | { tipo: "nenhum" };

export interface ItemJornada {
  /** Estável e único por fonte. */
  id: string;
  fonte: FonteItemJornada;
  rotuloFonte: string;
  titulo: string;
  situacao: SituacaoItemJornada;
  /** ISO; usado para ordenar (mais recente primeiro). */
  data: string;
  municipio?: string;
  participante: boolean;
  destino: DestinoItemJornada;
  atividade?: AtividadeRegistrada;
  participacao?: ParticipacaoOuvirJornada;
}

/** Entrevista do OUVIR como devolvida por listarEntrevistasOuvir (só os campos usados aqui). */
export interface EntrevistaJornada {
  id: string;
  conector_id: string;
  instrumento: string;
  status: string;
  criado_em: string;
  atualizado_em: string;
  resposta?: { identificacao?: unknown } | null;
}

export interface ParticipacaoOuvirJornada {
  entrevista_id: string;
  instrumento: string;
  autor_nome: string;
  situacao: "pendente_validacao" | "aprovada";
  pontos: number;
  data: string;
}

const situacaoDoFiltro: Record<SituacaoAtuacao, SituacaoItemJornada> = {
  em_analise: "em_validacao",
  aprovado: "aprovada",
  ajustes_solicitados: "ajustes_solicitados",
};

export const rotulosFiltroJornada: { id: FiltroJornada; rotulo: string; vazio: string }[] = [
  { id: "todas", rotulo: "Todas", vazio: "Nenhum registro encontrado." },
  { id: "em_validacao", rotulo: "Em validação", vazio: "Nenhum registro em validação." },
  { id: "aprovada", rotulo: "Aprovadas", vazio: "Nenhum registro aprovado." },
  { id: "ajustes_solicitados", rotulo: "Ajustes solicitados", vazio: "Nenhum registro com ajustes solicitados." },
];

const nomeInstrumento = (instrumento: string) => instrumentosOuvir.find(({ id }) => id === instrumento)?.titulo ?? "Entrevista";
const instrumentoValido = (instrumento: string): instrumento is InstrumentoOuvirId => instrumentosOuvir.some(({ id }) => id === instrumento);

function rotuloAtividade(atividade: AtividadeRegistrada) {
  if (atividade.missaoId === missaoMapeamentoOportunidadesId) return "Oportunidade";
  if (atividade.missaoId === missaoMapeamentoLacunasId) return "Lacuna";
  if (atividade.missaoId === missaoArticulacoesRealizadasId) return "Articulação realizada";
  return "Atividade";
}

function destinoAtividade(atividade: AtividadeRegistrada): DestinoItemJornada {
  if (atividade.missaoId === missaoMapeamentoLacunasId) return { tipo: "modal", rota: "/mapeamento-lacunas", id: atividade.id };
  if (atividade.missaoId === missaoArticulacoesRealizadasId) return { tipo: "modal", rota: "/articulacoes-realizadas", id: atividade.id };
  return { tipo: "modal" };
}

function situacaoDaAtividade(atividade: AtividadeRegistrada): SituacaoItemJornada | null {
  if (atividade.status === "rascunho") return "rascunho";
  const situacao = situacaoAtividade(atividade.status);
  return situacao ? situacaoDoFiltro[situacao] : null;
}

function situacaoDoRegistro(status: string): SituacaoItemJornada | null {
  const situacao = situacaoRegistro(status);
  return situacao ? situacaoDoFiltro[situacao] : null;
}

function municipioDaEntrevista(entrevista: EntrevistaJornada): string | undefined {
  const identificacao = entrevista.resposta?.identificacao;
  if (!identificacao || typeof identificacao !== "object" || Array.isArray(identificacao)) return undefined;
  const valor = (identificacao as Record<string, unknown>)[campoMunicipioOuvir(entrevista.instrumento)];
  return typeof valor === "string" && valor.trim() ? valor.trim() : undefined;
}

export function consolidarAtividadesDaJornada({ autorId, excluirRegistrosDoAutor = false, atividades, compartilhadas, ambientes, suportes, entrevistas, participacoesOuvir }: {
  autorId: string;
  /** Conta de teste e perfil demonstrativo: Ambientes, Suporte e Ouvir ficam fora, como em "Minha atuação". */
  excluirRegistrosDoAutor?: boolean;
  atividades: readonly AtividadeRegistrada[];
  compartilhadas: readonly AtividadeRegistrada[];
  ambientes: readonly RegistroJornada[];
  suportes: readonly RegistroJornada[];
  entrevistas: readonly EntrevistaJornada[];
  participacoesOuvir: readonly ParticipacaoOuvirJornada[];
}): ItemJornada[] {
  const itens = new Map<string, ItemJornada>();
  const adicionar = (item: ItemJornada) => { if (!itens.has(item.id)) itens.set(item.id, item); };

  const incluirAtividade = (atividade: AtividadeRegistrada, participante: boolean) => {
    const situacao = situacaoDaAtividade(atividade);
    if (!situacao || (participante && situacao === "rascunho")) return;
    adicionar({
      id: `atividade:${atividade.id}`, fonte: "atividade", rotuloFonte: rotuloAtividade(atividade), titulo: atividade.titulo,
      situacao, data: atividade.criadoEm || atividade.data, ...(atividade.municipio ? { municipio: atividade.municipio } : {}),
      participante, destino: destinoAtividade(atividade), atividade,
    });
  };
  // Como antes: atividades próprias (inclusive rascunho) e compartilhadas de outros autores.
  atividades.filter((a) => a.conectorId === autorId).forEach((a) => incluirAtividade(a, false));
  compartilhadas.filter((a) => a.conectorId !== autorId).forEach((a) => incluirAtividade(a, true));

  if (!excluirRegistrosDoAutor) {
    for (const ambiente of ambientes) {
      const situacao = situacaoDoRegistro(ambiente.statusValidacao);
      if (!situacao) continue;
      adicionar({
        id: `ambiente:${ambiente.id}`, fonte: "ambiente", rotuloFonte: "Ambiente de inovação", titulo: ambiente.titulo, situacao,
        data: ambiente.criadoEm, ...(ambiente.municipio ? { municipio: ambiente.municipio } : {}), participante: false,
        destino: { tipo: "area", rotulo: "Abrir em Ambientes de inovação", rota: "/mapeamento-ambiente" },
      });
    }
    for (const suporte of suportes) {
      const situacao = situacaoDoRegistro(suporte.statusValidacao);
      if (!situacao) continue;
      adicionar({
        id: `suporte:${suporte.id}`, fonte: "suporte", rotuloFonte: "Mapeamento de suporte", titulo: suporte.titulo, situacao,
        data: suporte.criadoEm, ...(suporte.municipio ? { municipio: suporte.municipio } : {}), participante: false,
        destino: { tipo: "area", rotulo: "Abrir em Mapeamento de suporte", rota: "/mapeamento-suporte" },
      });
    }
    for (const entrevista of entrevistas) {
      const situacao = situacaoDoRegistro(entrevista.status);
      if (!situacao || entrevista.conector_id !== autorId) continue;
      const instrumento = nomeInstrumento(entrevista.instrumento);
      const municipio = municipioDaEntrevista(entrevista);
      adicionar({
        id: `ouvir:${entrevista.id}`, fonte: "ouvir", rotuloFonte: "Escuta — Ouvir", titulo: `Entrevista com ${instrumento}`, situacao,
        data: entrevista.atualizado_em || entrevista.criado_em, ...(municipio ? { municipio } : {}), participante: false,
        destino: instrumentoValido(entrevista.instrumento)
          ? { tipo: "area", rotulo: "Abrir em Ouvir", rota: "/ouvir", instrumento: entrevista.instrumento }
          : { tipo: "nenhum" },
      });
    }
  }

  // Participações no OUVIR: como antes (entrevistas de outros autores, pendentes ou aprovadas).
  for (const participacao of participacoesOuvir) {
    const instrumento = nomeInstrumento(participacao.instrumento);
    adicionar({
      id: `participacao-ouvir:${participacao.entrevista_id}`, fonte: "participacao_ouvir", rotuloFonte: "Participação — Ouvir",
      titulo: `Entrevista com ${instrumento}, cadastrada por ${participacao.autor_nome}`,
      situacao: participacao.situacao === "aprovada" ? "aprovada" : "em_validacao",
      data: participacao.data, participante: true, destino: { tipo: "nenhum" }, participacao,
    });
  }

  return [...itens.values()].sort((a, b) => (Date.parse(b.data) || 0) - (Date.parse(a.data) || 0));
}

export function itensDoFiltro(itens: readonly ItemJornada[], filtro: FiltroJornada) {
  return filtro === "todas" ? [...itens] : itens.filter((item) => item.situacao === filtro);
}

/**
 * Coluna "Missão relacionada": letra da ROTA ("O — Ouvir"), sempre pela tabela oficial
 * missão → movimento (movimentos.ts), e o nome da missão quando o catálogo o conhece.
 * Ambientes, Suporte e Ouvir usam a mesma missão por tipo de "Resultados do Núcleo".
 */
export function missaoRelacionadaDoItem(item: ItemJornada): { rota: string | null; missao: string | null } {
  const missaoId = item.atividade
    ? item.atividade.missaoId ?? item.atividade.missoesRelacionadas.find((id) => missaoTerritorialMap[id])
    : item.fonte === "ambiente" ? MISSAO_POR_TIPO_RESULTADO.ambientes
      : item.fonte === "suporte" ? MISSAO_POR_TIPO_RESULTADO.suporte
        : MISSAO_POR_TIPO_RESULTADO.ouvir;
  if (!missaoId) return { rota: null, missao: null };
  const movimento = movimentoDaMissao(missaoId);
  const nome = movimento ? nomeMovimento[movimento] : null;
  const config = missaoTerritorialMap[missaoId];
  return { rota: nome ? `${nome.charAt(0)} — ${nome}` : null, missao: config ? config.titulo : null };
}
