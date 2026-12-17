import { missoesTerritorio } from "@/data/missoes.config";
import type { MissaoTerritorialCalculada, RegistroJornada } from "@/types";

export type ContribuicaoMissao = Pick<RegistroJornada, "id" | "missaoId" | "statusValidacao"> & { pontuavel?: boolean };

/** Missões com meta mantêm a condição aprovada/sem pendências; as sem meta não concluem. */
export function calcularMissoes(registros: readonly ContribuicaoMissao[]): MissaoTerritorialCalculada[] {
  const registrosPorId = new Map<string, ContribuicaoMissao>();
  for (const registro of registros) {
    const anterior = registrosPorId.get(registro.id);
    if (!anterior || (registro.statusValidacao === "aprovado" && anterior.statusValidacao !== "aprovado")) {
      registrosPorId.set(registro.id, registro);
    }
  }
  const registrosUnicos = [...registrosPorId.values()];
  return missoesTerritorio.filter((m) => m.ativo).map((m) => {
    const daMissao = registrosUnicos.filter((r) => r.missaoId === m.id);
    const aprovados = daMissao.filter((r) => r.statusValidacao === "aprovado").length;
    const emValidacao = daMissao.filter((r) => r.statusValidacao === "em_validacao").length;
    const emAjuste = daMissao.filter((r) => r.statusValidacao === "ajustes_solicitados").length;
    const registrosPontuaveis = m.pontuacaoOficial && m.pontuacaoPorRegistro
      ? daMissao.filter((r) => r.statusValidacao === "aprovado" && r.pontuavel !== false).length
      : 0;
    const progressoAtual = m.pontuacaoPorRegistro ? aprovados : Math.min(aprovados, m.metaTotal);
    const percentual = m.metaTotal > 0 ? Math.min(100, Math.round((progressoAtual / m.metaTotal) * 100)) : 0;
    const status: MissaoTerritorialCalculada["status"] = m.pontuacaoPorRegistro
      ? progressoAtual > 0 ? "andamento" : emAjuste > 0 ? "ajustes" : emValidacao > 0 ? "validacao" : "nao_iniciada"
      : progressoAtual >= m.metaTotal && emValidacao === 0 && emAjuste === 0 ? "concluida" : emAjuste > 0 ? "ajustes" : emValidacao > 0 ? "validacao" : progressoAtual > 0 ? "andamento" : "nao_iniciada";
    return { ...m, progressoAtual, registrosPontuaveis, percentualProgresso: percentual, restante: Math.max(0, m.metaTotal - progressoAtual), registrosEmValidacao: emValidacao, registrosEmAjuste: emAjuste, status };
  });
}

export function somarPontuacao(missoes: readonly MissaoTerritorialCalculada[]): number {
  return missoes.reduce((s, m) => s + (m.pontuacaoOficial && m.pontuacaoPorRegistro
    ? m.registrosPontuaveis * m.pontuacao
    : 0), 0);
}

/** Usa o histórico legado como recuperação sem somá-lo duas vezes ao cálculo atual. */
export function reconciliarPontuacaoHistorica(calculada: number, historica: number): number {
  return Math.max(calculada, historica);
}
