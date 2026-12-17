import type { MovimentoId } from "@/data/movimentos";
import { missaoTerritorialMap } from "@/data/missoes.config";
import type { MissaoTerritorialCalculada } from "@/types";
import { missaoSuporteId } from "./mapeamentoSuporte";
import { missaoMapeamentoLacunasId, missaoMapeamentoOportunidadesId } from "./mapeamentoOportunidadesLacunas";
import { instrumentosOuvir } from "./instrumentosOuvir";

/**
 * APRESENTAÇÃO DAS MISSÕES — camada somente visual.
 *
 * Define o subtítulo do movimento e os cartões exibidos para a usuária.
 * Não altera o banco de dados, os identificadores persistidos (`missao_id`),
 * as metas, a pontuação real nem as regras de progresso: a associação
 * missão → movimento continua exclusiva de `movimentos.ts`.
 *
 * Quando um cartão representa uma missão já existente, ele referencia o ID
 * legado dessa missão. Quando ainda não existe missão correspondente no banco,
 * o cartão não referencia nenhuma: o registro segue sem vínculo de missão e
 * sem contabilizar pontuação, até que a regra seja aprovada e ativada à parte.
 */
export interface CartaoMissao {
  chave: string;
  titulo: string;
  descricao: string;
  categorias: string[];
  cta: string;
  /** Pontos informativos após aprovação; não ativa regra de cálculo. */
  pontosAprovacao: number;
  /** ID persistente, incluindo missões com formulário específico. */
  missaoId?: string;
  /** Recompensa concedida por registro aprovado. */
  pontuacaoPorRegistro?: boolean;
  /** Ícone exibido quando o cartão não tem missão vinculada. */
  icone?: string;
  /** Ícone do catálogo nos cards de TRADUZIR. */
  iconeMissao?: string;
}

export interface BlocoMovimento {
  subtitulo?: string;
  cartoes: CartaoMissao[];
}

function pontuacaoConfigurada(missaoId: string) {
  const missao = missaoTerritorialMap[missaoId];
  if (!missao) throw new Error(`Missão sem configuração de pontuação: ${missaoId}`);
  return missao.pontuacao;
}

function tituloConfigurado(missaoId: string) {
  const missao = missaoTerritorialMap[missaoId];
  if (!missao) throw new Error(`Missão sem configuração: ${missaoId}`);
  return missao.titulo;
}

export const apresentacaoMissoes: Partial<Record<MovimentoId, BlocoMovimento>> = {
  reconhecer: {
    cartoes: [
      {
        chave: "ambientes",
        titulo: "Mapeamento de ambientes",
        descricao: "Identifique e registre ambientes que promovem a inovação no território.",
        categorias: ["Incubadora", "Aceleradora", "Parque Tecnológico", "NIT", "Outros (especificar)"],
        cta: "Cadastrar ambiente",
        pontosAprovacao: pontuacaoConfigurada("exp-ambiente"),
        pontuacaoPorRegistro: true,
        missaoId: "exp-ambiente",
      },
      {
        chave: "suporte",
        titulo: "Mapeamento de suporte",
        descricao: "Identifique e registre mecanismos de apoio e incentivo à inovação no território.",
        categorias: [
          "Leis",
          "Programas de Inovação",
          "Editais de Fomento",
          "Órgãos Públicos",
          "Feiras e Eventos de Inovação",
          "Pesquisa",
          "Outros (especificar)",
        ],
        cta: "Cadastrar suporte",
        pontosAprovacao: pontuacaoConfigurada(missaoSuporteId),
        pontuacaoPorRegistro: true,
        missaoId: missaoSuporteId,
        icone: "🛠️",
      },
    ],
  },
};

export type FonteMissaoExibida = "atividades" | "ambientes" | "suportes" | "ouvir";
export interface MissaoExibidaConector {
  movimento: MovimentoId;
  missaoId: string;
  titulo: string;
  xpPorRegistro: number;
  fonte: FonteMissaoExibida;
  instrumento?: string;
}

/** Catálogo único das missões que a Jornada realmente apresenta ao Conector. */
export const missoesExibidasConector: readonly MissaoExibidaConector[] = [
  ...(apresentacaoMissoes.reconhecer?.cartoes ?? []).flatMap((cartao) => cartao.missaoId ? [{
    movimento: "reconhecer" as const,
    missaoId: cartao.missaoId,
    titulo: cartao.titulo,
    xpPorRegistro: cartao.pontosAprovacao,
    fonte: cartao.chave === "ambientes" ? "ambientes" as const : "suportes" as const,
  }] : []),
  ...instrumentosOuvir.map((instrumento) => ({
    movimento: "ouvir" as const,
    missaoId: "exp-escuta",
    titulo: instrumento.titulo,
    xpPorRegistro: pontuacaoConfigurada("exp-escuta"),
    fonte: "ouvir" as const,
    instrumento: instrumento.id,
  })),
  ...[missaoMapeamentoOportunidadesId, missaoMapeamentoLacunasId].map((missaoId) => ({
    movimento: "traduzir" as const,
    missaoId,
    titulo: tituloConfigurado(missaoId),
    xpPorRegistro: pontuacaoConfigurada(missaoId),
    fonte: "atividades" as const,
  })),
  {
    movimento: "articular" as const,
    missaoId: "tra-articulacoes-realizadas",
    titulo: tituloConfigurado("tra-articulacoes-realizadas"),
    xpPorRegistro: pontuacaoConfigurada("tra-articulacoes-realizadas"),
    fonte: "atividades" as const,
  },
];

export const idsMissoesExibidasConector = new Set(missoesExibidasConector.map(({ missaoId }) => missaoId));

export function missoesExibidasDoMovimento(movimento: MovimentoId) {
  return missoesExibidasConector.filter((missao) => missao.movimento === movimento);
}

export const rotulosResumoAcompanhamento = {
  semRegistros: "Sem registros",
  emValidacao: "Em validação",
  ajustesSolicitados: "Ajustes solicitados",
  comAprovados: "Com aprovados",
  desconhecido: "Situação não identificada",
} as const;

export function apresentacaoDoMovimento(
  movimento: MovimentoId,
  missoes: MissaoTerritorialCalculada[],
) {
  const idsMapeamentoTraduzir = new Set([missaoMapeamentoOportunidadesId, missaoMapeamentoLacunasId]);
  const bloco: BlocoMovimento | undefined = movimento === "articular"
    ? {
        cartoes: missoes.map((missao) => ({
          chave: missao.id,
          titulo: missao.titulo,
          descricao: missao.descricao,
          categorias: [],
          cta: missao.cta,
          pontosAprovacao: missao.pontuacao,
          pontuacaoPorRegistro: Boolean(missao.pontuacaoPorRegistro),
          missaoId: missao.id,
        })),
      }
    : movimento === "traduzir"
      ? {
          cartoes: missoes.filter((missao) => idsMapeamentoTraduzir.has(missao.id)).map((missao) => ({
            chave: missao.id,
            titulo: missao.titulo,
            descricao: missao.descricao,
            categorias: [],
            cta: missao.cta,
            pontosAprovacao: missao.pontuacao,
            pontuacaoPorRegistro: true,
            missaoId: missao.id,
            iconeMissao: missao.icone,
          })),
        }
      : apresentacaoMissoes[movimento];
  return { bloco, missoes: bloco ? [] : missoes };
}

export function textosPontuacaoCartao(cartao: CartaoMissao) {
  return {
    destaque: cartao.pontuacaoPorRegistro
      ? `+${cartao.pontosAprovacao} XP`
      : `+${cartao.pontosAprovacao} pts ao concluir`,
    auxiliar: cartao.pontuacaoPorRegistro
      ? `Cada cadastro realizado gera ${cartao.pontosAprovacao} XP após validação da Coordenação.`
      : "",
  };
}
