import type { MissaoTerritorialConfig } from "@/types";
import { missaoSuporteId } from "./mapeamentoSuporte";

/**
 * MOVIMENTOS OFICIAIS DA ROTA DA INOVAÇÃO
 * Camada de compatibilidade: os IDs das missões (missao_id) são imutáveis e
 * persistidos; o movimento é derivado SOMENTE desta tabela explícita —
 * nunca do prefixo do identificador. O campo legado `dimensao` permanece
 * intacto para os componentes que ainda o utilizam.
 */
export type MovimentoId = "reconhecer" | "ouvir" | "traduzir" | "articular";

export const ordemMovimentos: MovimentoId[] = ["reconhecer", "ouvir", "traduzir", "articular"];

export const nomeMovimento: Record<MovimentoId, string> = {
  reconhecer: "Reconhecer",
  ouvir: "Ouvir",
  traduzir: "Traduzir",
  articular: "Articular",
};

export const movimentoPorMissao: Readonly<Record<string, MovimentoId>> = Object.freeze({
  "exp-mapear-ator": "reconhecer",
  "exp-ambiente": "reconhecer",
  [missaoSuporteId]: "reconhecer",
  "des-iniciativa": "reconhecer",
  "exp-escuta": "ouvir",
  "des-oportunidade": "ouvir",
  "des-mapeamento-oportunidades": "traduzir",
  "des-mapeamento-lacunas": "traduzir",
  "des-vocacao": "traduzir",
  "tra-oficina": "traduzir",
  "tra-resultado": "traduzir",
  "con-articulacao": "articular",
  "tra-articulacoes-realizadas": "articular",
  "con-conexao-atores": "articular",
  "con-outro-nucleo": "articular",
  "tra-mobilizar": "articular",
});

export function movimentoDaMissao(missaoId: string): MovimentoId | undefined {
  return movimentoPorMissao[missaoId];
}

export function missoesDoMovimento<T extends Pick<MissaoTerritorialConfig, "id" | "ativo">>(
  missoes: T[],
  movimento: MovimentoId,
): T[] {
  return missoes.filter((m) => m.ativo && movimentoPorMissao[m.id] === movimento);
}

/** % de progresso por movimento, a partir do progresso já calculado (aprovados). */
export function calcularProgressoPorMovimento(
  missoes: (Pick<MissaoTerritorialConfig, "id" | "ativo" | "metaTotal"> & { progressoAtual: number })[],
): Record<MovimentoId, number> {
  return Object.fromEntries(
    ordemMovimentos.map((mov) => {
      const lista = missoesDoMovimento(missoes, mov).filter((m) => m.metaTotal > 0);
      const meta = lista.reduce((s, m) => s + m.metaTotal, 0);
      const feito = lista.reduce((s, m) => s + Math.min(m.progressoAtual, m.metaTotal), 0);
      return [mov, meta > 0 ? Math.round((feito / meta) * 100) : 0];
    }),
  ) as Record<MovimentoId, number>;
}

export function pontuacaoTotalMovimento(
  missoes: Pick<MissaoTerritorialConfig, "id" | "ativo" | "pontuacao" | "metaTotal" | "pontuacaoPorRegistro" | "pontuacaoOficial">[],
  movimento: MovimentoId,
): number {
  return missoesDoMovimento(missoes, movimento).filter((m) => m.pontuacaoOficial && !m.pontuacaoPorRegistro).reduce(
    (s, m) => s + m.pontuacao * (m.pontuacaoPorRegistro ? m.metaTotal : 1),
    0,
  );
}
