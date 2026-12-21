import { instrumentosOuvir } from "@/data/instrumentosOuvir";
import { tipoAtividadeMap } from "@/data/atividades.config";
import type { AtividadeRegistrada, RegistroJornada } from "@/types";

/** Situação comum aos quatro tipos de registro em "Minha atuação". */
export type SituacaoAtuacao = "em_analise" | "ajustes_solicitados" | "aprovado";
export type TipoRegistroAtuacao = "atividade" | "ambiente" | "suporte" | "ouvir";

export interface RegistroAtuacao {
  chave: string;
  tipo: TipoRegistroAtuacao;
  rotuloTipo: string;
  titulo: string;
  situacao: SituacaoAtuacao;
  /** Data exibida na linha (ISO). */
  data: string;
  /** Momento do registro, usado para ordenar (ISO). */
  ordem: string;
}

/** Entrevista do OUVIR como devolvida por `listarEntrevistasOuvir` (somente os campos usados aqui). */
export interface EntrevistaAtuacao {
  id: string;
  conector_id: string;
  instrumento: string;
  status: string;
  criado_em: string;
  atualizado_em: string;
}

export const rotuloSituacaoAtuacao: Record<SituacaoAtuacao, string> = {
  em_analise: "Em análise",
  ajustes_solicitados: "Ajustes solicitados",
  aprovado: "Aprovado",
};

export function situacaoAtividade(status: AtividadeRegistrada["status"]): SituacaoAtuacao | null {
  if (status === "aprovada") return "aprovado";
  if (status === "ajustes_solicitados") return "ajustes_solicitados";
  if (status === "em_validacao" || status === "enviada") return "em_analise";
  return null;
}

/** Situação de Ambientes, Suporte e Ouvir (e de qualquer status textual); null para rascunho/desconhecido. */
export function situacaoRegistro(status: string): SituacaoAtuacao | null {
  if (status === "aprovado" || status === "aprovada") return "aprovado";
  if (status === "ajustes_solicitados") return "ajustes_solicitados";
  if (["em_validacao", "pendente_validacao", "enviada", "enviado", "em_analise", "em_avaliacao"].includes(status)) return "em_analise";
  return null;
}

/**
 * Consolida os registros do PRÓPRIO autor nas quatro fontes da Jornada
 * (atividades, Ambientes, Suporte e entrevistas do OUVIR), sem rascunhos,
 * sem demonstrativos e sem participações em registros de outros autores.
 * Cada registro aparece uma vez (chave por fonte e id).
 */
export function consolidarAtuacaoConector({ autorId, excluirTudo = false, atividades, ambientes, suportes, entrevistas }: {
  autorId: string;
  /** Conta de teste e perfil demonstrativo ficam fora das contagens. */
  excluirTudo?: boolean;
  atividades: readonly AtividadeRegistrada[];
  /** Ambientes do autor (o contexto já remove rascunhos e demonstrativos). */
  ambientes: readonly RegistroJornada[];
  /** Suportes do autor (o contexto já remove rascunhos e demonstrativos). */
  suportes: readonly RegistroJornada[];
  entrevistas: readonly EntrevistaAtuacao[];
}) {
  const registros = new Map<string, RegistroAtuacao>();
  const adicionar = (registro: RegistroAtuacao) => { if (!registros.has(registro.chave)) registros.set(registro.chave, registro); };

  if (!excluirTudo) {
    for (const atividade of atividades) {
      const situacao = situacaoAtividade(atividade.status);
      if (!situacao || atividade.demonstrativo || atividade.conectorId !== autorId) continue;
      const tipo = tipoAtividadeMap[atividade.tipoId];
      adicionar({
        chave: `atividade:${atividade.id}`, tipo: "atividade",
        rotuloTipo: `${tipo?.rotulo ?? "Atividade"}${tipo?.legado ? " · Legado" : ""}`,
        titulo: atividade.titulo, situacao, data: atividade.data || atividade.criadoEm, ordem: atividade.criadoEm || atividade.data,
      });
    }
    for (const ambiente of ambientes) {
      const situacao = situacaoRegistro(ambiente.statusValidacao);
      if (!situacao) continue;
      adicionar({ chave: `ambiente:${ambiente.id}`, tipo: "ambiente", rotuloTipo: "Ambiente", titulo: ambiente.titulo, situacao, data: ambiente.criadoEm, ordem: ambiente.criadoEm });
    }
    for (const suporte of suportes) {
      const situacao = situacaoRegistro(suporte.statusValidacao);
      if (!situacao) continue;
      adicionar({ chave: `suporte:${suporte.id}`, tipo: "suporte", rotuloTipo: "Suporte", titulo: suporte.titulo, situacao, data: suporte.criadoEm, ordem: suporte.criadoEm });
    }
    for (const entrevista of entrevistas) {
      const situacao = situacaoRegistro(entrevista.status);
      if (!situacao || entrevista.conector_id !== autorId) continue;
      const instrumento = instrumentosOuvir.find(({ id }) => id === entrevista.instrumento)?.titulo ?? "Entrevista";
      adicionar({
        chave: `ouvir:${entrevista.id}`, tipo: "ouvir", rotuloTipo: `Ouvir · ${instrumento}`,
        titulo: `Entrevista com ${instrumento}`, situacao, data: entrevista.atualizado_em || entrevista.criado_em, ordem: entrevista.atualizado_em || entrevista.criado_em,
      });
    }
  }

  const lista = [...registros.values()].sort((a, b) => b.ordem.localeCompare(a.ordem));
  return {
    registros: lista,
    registradas: lista.length,
    emAnalise: lista.filter(({ situacao }) => situacao === "em_analise").length,
    ajustes: lista.filter(({ situacao }) => situacao === "ajustes_solicitados").length,
    aprovadas: lista.filter(({ situacao }) => situacao === "aprovado").length,
  };
}
