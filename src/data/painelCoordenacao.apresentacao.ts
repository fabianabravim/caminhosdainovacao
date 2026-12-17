export type SituacaoNucleo = "sem-registros" | "aguardando-analise" | "em-elaboracao" | "tudo-analisado";

const rotulosOuvir: Readonly<Record<string, string>> = {
  gestores_publicos: "Gestores Públicos",
  setor_produtivo: "Setor Produtivo",
  instituicoes_pesquisa_inovacao: "Instituições de Pesquisa e Inovação",
  inovadores: "Inovadores",
};

const rotulosSituacao: Readonly<Record<string, string>> = {
  rascunho: "Rascunho",
  enviada: "Em validação",
  em_validacao: "Em validação",
  pendente_validacao: "Em validação",
  aprovada: "Aprovada",
  aprovado: "Aprovada",
  ajustes_solicitados: "Ajustes solicitados",
  rejeitada: "Rejeitada",
  em_andamento: "Em andamento",
  concluida: "Concluída",
};

export function rotuloHistorico(tipo: string, titulo: string): string {
  if (tipo === "ouvir") {
    const instrumento = rotulosOuvir[titulo];
    return instrumento ? `Entrevista — ${instrumento}` : "Entrevista OUVIR";
  }

  return titulo.trim() || "Registro da plataforma";
}

export function rotuloSituacao(status: string): string {
  return rotulosSituacao[status] ?? "Situação registrada";
}

export function situacaoNucleo(registros: number, pendencias: number, aprovados: number): SituacaoNucleo {
  if (registros === 0) return "sem-registros";
  if (pendencias > 0) return "aguardando-analise";
  const restante = registros - pendencias - aprovados;
  if (restante > 0) return "em-elaboracao";
  return "tudo-analisado";
}

export function tomDoNumero(valor: number): "zero" | "positivo" {
  return valor > 0 ? "positivo" : "zero";
}

const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function rotuloMes(mes: string): string {
  const numero = Number(mes.slice(5, 7));
  return meses[numero - 1] ?? "—";
}

export function rotuloContadorAprovacoes(total: number): string {
  return total.toLocaleString("pt-BR");
}
