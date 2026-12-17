import { movimentoDaMissao, ordemMovimentos, type MovimentoId } from "@/data/movimentos";
import { somarPontuacao } from "@/data/pontuacao";
import type { consolidarPainelCoordenacao } from "@/data/painelCoordenacao";

type Painel = ReturnType<typeof consolidarPainelCoordenacao>;
export type FiltroRanking = "todas" | MovimentoId;
export type LinhaRanking = {
  id: string;
  nome: string;
  nucleo: string;
  pontos: number;
  aprovados: number;
  emValidacao: number;
  ajustes: number;
  conectoresAtivos?: number;
};

function agrega(progresso: Painel["progressoPorConector"][number] | Painel["progressoPorNucleo"][number], filtro: FiltroRanking) {
  const ids = new Set(progresso.missoes.filter((m) => filtro === "todas" || movimentoDaMissao(m.id) === filtro).map((m) => m.id));
  const missoes = progresso.missoes.filter((m) => ids.has(m.id));
  const registros = progresso.registros.filter((r) => r.missaoId !== null && ids.has(r.missaoId));
  return {
    pontos: somarPontuacao(missoes),
    aprovados: registros.filter((r) => r.statusValidacao === "aprovado").length,
    emValidacao: registros.filter((r) => r.statusValidacao === "em_validacao").length,
    ajustes: registros.filter((r) => r.statusValidacao === "ajustes_solicitados").length,
  };
}

function ordenar(linhas: LinhaRanking[]) {
  return linhas.sort((a, b) => b.pontos - a.pontos || b.aprovados - a.aprovados || a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
}

export function rankingNucleos(painel: Painel, filtro: FiltroRanking = "todas"): LinhaRanking[] {
  const progresso = new Map(painel.progressoPorNucleo.map((p) => [p.id, p]));
  return ordenar(painel.porNucleo.map((nucleo) => ({
    id: nucleo.id,
    nome: nucleo.nome,
    nucleo: nucleo.nome,
    conectoresAtivos: nucleo.conectoresAtivos,
    ...agrega(progresso.get(nucleo.id)!, filtro),
  })));
}

export function rankingConectores(painel: Painel, filtro: FiltroRanking = "todas"): LinhaRanking[] {
  const progresso = new Map(painel.progressoPorConector.map((p) => [p.id, p]));
  const nucleos = new Map(painel.porNucleo.map((nucleo) => [nucleo.id, nucleo.nome]));
  return ordenar(painel.porConector.filter((conector) => conector.ativo).map((conector) => ({
    id: conector.id,
    nome: conector.nome,
    nucleo: nucleos.get(conector.nucleoId ?? "") ?? "Sem Núcleo",
    ...agrega(progresso.get(conector.id)!, filtro),
  })));
}

export const filtrosRanking: readonly FiltroRanking[] = ["todas", ...ordemMovimentos];
