import { missaoArticulacoesRealizadasId } from "@/data/articulacoesRealizadas";
import { instrumentosOuvir, type InstrumentoOuvirId } from "@/data/instrumentosOuvir";
import { missaoMapeamentoLacunasId, missaoMapeamentoOportunidadesId } from "@/data/mapeamentoOportunidadesLacunas";
import { missaoSuporteId } from "@/data/mapeamentoSuporte";
import { missoesExibidasConector } from "@/data/missoes.apresentacao";
import { movimentoDaMissao, nomeMovimento, ordemMovimentos, type MovimentoId } from "@/data/movimentos";
import { nomeNucleoExibicao, nucleos } from "@/data/nucleos";

/**
 * Resultados reais dos Núcleos: só totais de registros aprovados, vindos da função
 * `resumo_resultados_nucleos`. Nunca carregam nomes, respostas, títulos ou autores.
 */
export type TipoResultadoNucleo = "ouvir" | "ambientes" | "suporte" | "oportunidades" | "lacunas" | "articulacoes";

/** Linha devolvida pela função do banco: uma por Núcleo × tipo (zeros incluídos). */
export interface LinhaResumoResultadosNucleos {
  nucleo_id: string;
  tipo: string;
  instrumento: string | null;
  total: number;
}

export interface ResultadosNucleo {
  nucleoId: string;
  /** Sempre do catálogo local, nunca do banco. */
  nome: string;
  totais: Record<TipoResultadoNucleo, number>;
  escutasPorInstrumento: Record<InstrumentoOuvirId, number>;
  totalOuvir: number;
  totalAprovados: number;
}

export const TIPOS_RESULTADO_NUCLEO: readonly TipoResultadoNucleo[] = [
  "ouvir",
  "ambientes",
  "suporte",
  "oportunidades",
  "lacunas",
  "articulacoes",
];

export const ROTULOS_RESULTADO_NUCLEO: Record<TipoResultadoNucleo, string> = {
  ouvir: "Escutas realizadas (Ouvir)",
  ambientes: "Ambientes de inovação",
  suporte: "Mapeamento de suporte",
  oportunidades: "Oportunidades",
  lacunas: "Lacunas",
  articulacoes: "Articulações realizadas",
};

/** Instrumentos na ordem e com os nomes da interface do Ouvir. */
export const INSTRUMENTOS_RESULTADO_OUVIR: readonly { id: InstrumentoOuvirId; rotulo: string }[] =
  instrumentosOuvir.map(({ id, titulo }) => ({ id, rotulo: titulo }));

const tiposValidos = new Set<string>(TIPOS_RESULTADO_NUCLEO);
const instrumentosValidos = new Set<string>(INSTRUMENTOS_RESULTADO_OUVIR.map(({ id }) => id));

function totaisZerados(): Record<TipoResultadoNucleo, number> {
  return { ouvir: 0, ambientes: 0, suporte: 0, oportunidades: 0, lacunas: 0, articulacoes: 0 };
}

function escutasZeradas(): Record<InstrumentoOuvirId, number> {
  return { gestores_publicos: 0, setor_produtivo: 0, instituicoes_pesquisa_inovacao: 0, inovadores: 0 };
}

/** Total aceito: inteiro não negativo (número ou texto só com dígitos, como o bigint pode chegar). */
function totalValido(valor: unknown): number | null {
  const numero = typeof valor === "number" ? valor : typeof valor === "string" && /^\d+$/.test(valor.trim()) ? Number(valor) : NaN;
  return Number.isSafeInteger(numero) && numero >= 0 ? numero : null;
}

/**
 * Valida as linhas recebidas e agrega por Núcleo. Nunca lança: linhas com tipo, instrumento,
 * Núcleo ou total desconhecidos são ignoradas. Núcleos ausentes da resposta aparecem com zeros.
 * A lista sai em ordem alfabética pelo nome do catálogo local, sem qualquer classificação.
 */
export function consolidarResultadosNucleos(linhas: unknown): ResultadosNucleo[] {
  const porNucleo = new Map<string, ResultadosNucleo>(
    nucleos.map((nucleo) => [nucleo.id, {
      nucleoId: nucleo.id,
      nome: nomeNucleoExibicao(nucleo.id),
      totais: totaisZerados(),
      escutasPorInstrumento: escutasZeradas(),
      totalOuvir: 0,
      totalAprovados: 0,
    }]),
  );

  for (const linha of Array.isArray(linhas) ? linhas : []) {
    if (!linha || typeof linha !== "object") continue;
    const { nucleo_id: nucleoId, tipo, instrumento, total } = linha as Record<string, unknown>;
    const resultado = typeof nucleoId === "string" ? porNucleo.get(nucleoId) : undefined;
    const quantidade = totalValido(total);
    if (!resultado || typeof tipo !== "string" || !tiposValidos.has(tipo) || quantidade === null) continue;
    if (tipo === "ouvir") {
      if (typeof instrumento !== "string" || !instrumentosValidos.has(instrumento)) continue;
      resultado.escutasPorInstrumento[instrumento as InstrumentoOuvirId] += quantidade;
    } else if (instrumento !== null && instrumento !== undefined) {
      continue;
    }
    resultado.totais[tipo as TipoResultadoNucleo] += quantidade;
  }

  return [...porNucleo.values()]
    .map((resultado) => ({
      ...resultado,
      totalOuvir: resultado.totais.ouvir,
      totalAprovados: TIPOS_RESULTADO_NUCLEO.reduce((soma, tipo) => soma + resultado.totais[tipo], 0),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/**
 * Missão de cada tipo de registro devolvido pela função, a partir das constantes já usadas pelo
 * cadastro e pela Jornada. Ouvir e Ambientes não têm constante exportada própria: vêm do catálogo
 * único da Jornada (missoesExibidasConector), pela fonte do registro.
 */
const missaoDaFonte = (fonte: "ouvir" | "ambientes") => missoesExibidasConector.find((missao) => missao.fonte === fonte)?.missaoId;

export const MISSAO_POR_TIPO_RESULTADO: Readonly<Record<TipoResultadoNucleo, string | undefined>> = {
  ouvir: missaoDaFonte("ouvir"),
  ambientes: missaoDaFonte("ambientes"),
  suporte: missaoSuporteId,
  oportunidades: missaoMapeamentoOportunidadesId,
  lacunas: missaoMapeamentoLacunasId,
  articulacoes: missaoArticulacoesRealizadasId,
};

/**
 * Letra da ROTA de cada tipo: derivada SOMENTE da tabela oficial missão → movimento
 * (movimentos.ts). Tipo sem movimento definido fica em "Outros registros".
 */
export const MOVIMENTO_POR_TIPO_RESULTADO: Readonly<Record<TipoResultadoNucleo, MovimentoId | null>> = Object.fromEntries(
  TIPOS_RESULTADO_NUCLEO.map((tipo) => {
    const missaoId = MISSAO_POR_TIPO_RESULTADO[tipo];
    return [tipo, (missaoId && movimentoDaMissao(missaoId)) || null];
  }),
) as Record<TipoResultadoNucleo, MovimentoId | null>;

export type GrupoResultadoId = MovimentoId | "outros";

export interface GrupoResultadosNucleo {
  id: GrupoResultadoId;
  /** Primeira letra do nome do movimento, como no cadastro; null em "Outros registros". */
  letra: string | null;
  nome: string;
  /** "R — Reconhecer"; o nome completo sempre acompanha a letra. */
  titulo: string;
  tipos: { tipo: TipoResultadoNucleo; total: number }[];
  /** null quando a letra ainda não tem tipo ligado a resultados ("em definição"). */
  total: number | null;
}

export const NOME_GRUPO_OUTROS = "Outros registros";

/**
 * Totais do Núcleo por letra da ROTA, na ordem oficial dos movimentos. "Outros registros" só
 * aparece se algum tipo não tiver movimento. Sem pontuação nem classificação.
 */
export function gruposResultadosNucleo(
  resultado: ResultadosNucleo,
  movimentoPorTipo: Readonly<Record<TipoResultadoNucleo, MovimentoId | null>> = MOVIMENTO_POR_TIPO_RESULTADO,
): GrupoResultadosNucleo[] {
  const montar = (id: GrupoResultadoId, letra: string | null, nome: string, tipos: TipoResultadoNucleo[]): GrupoResultadosNucleo => {
    const itens = tipos.map((tipo) => ({ tipo, total: resultado.totais[tipo] }));
    return {
      id,
      letra,
      nome,
      titulo: letra ? `${letra} — ${nome}` : nome,
      tipos: itens,
      total: itens.length ? itens.reduce((soma, item) => soma + item.total, 0) : null,
    };
  };
  const grupos = ordemMovimentos.map((movimento) => montar(
    movimento,
    nomeMovimento[movimento].charAt(0),
    nomeMovimento[movimento],
    TIPOS_RESULTADO_NUCLEO.filter((tipo) => movimentoPorTipo[tipo] === movimento),
  ));
  const semLetra = TIPOS_RESULTADO_NUCLEO.filter((tipo) => !movimentoPorTipo[tipo] || !ordemMovimentos.includes(movimentoPorTipo[tipo]!));
  return semLetra.length ? [...grupos, montar("outros", null, NOME_GRUPO_OUTROS, semLetra)] : grupos;
}
