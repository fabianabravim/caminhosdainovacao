import type { MovimentoId } from "@/data/movimentos";
import type { MissaoTerritorialCalculada } from "@/types";
import { missaoSuporteId } from "./mapeamentoSuporte";
import { missaoMapeamentoLacunasId, missaoMapeamentoOportunidadesId } from "./mapeamentoOportunidadesLacunas";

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
  /** Ícone do catálogo e texto complementar nos cards de TRADUZIR. */
  iconeMissao?: string;
  textoPontuacaoAuxiliar?: string;
}

export interface BlocoMovimento {
  subtitulo?: string;
  cartoes: CartaoMissao[];
}

export const apresentacaoMissoes: Partial<Record<MovimentoId, BlocoMovimento>> = {
  reconhecer: {
    subtitulo: "Dados Secundários",
    cartoes: [
      {
        chave: "ambientes",
        titulo: "Mapeamento de ambientes",
        descricao: "Identifique e registre ambientes que promovem a inovação no território.",
        categorias: ["Incubadora", "Aceleradora", "Parque Tecnológico", "NIT", "Outros (especificar)"],
        cta: "Cadastrar ambiente",
        pontosAprovacao: 50,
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
        pontosAprovacao: 40,
        pontuacaoPorRegistro: true,
        missaoId: missaoSuporteId,
        icone: "🛠️",
      },
    ],
  },
};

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
            textoPontuacaoAuxiliar: "Cada cadastro realizado gera 50 XP após validação da Coordenação.",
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
      ? cartao.textoPontuacaoAuxiliar ?? `Cada cadastro realizado gera ${cartao.pontosAprovacao} XP após validação da Coordenação.`
      : "",
  };
}
