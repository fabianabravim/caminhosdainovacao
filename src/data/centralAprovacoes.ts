export type FonteContagem<T> = { data?: readonly T[] | undefined; error: boolean };

export function resumirContagensCentral<T>(fontes: readonly FonteContagem<T>[]) {
  const carregadas = fontes.filter((fonte) => !fonte.error && fonte.data !== undefined);
  const concluido = fontes.every((fonte) => fonte.error || fonte.data !== undefined);
  return {
    total: concluido && carregadas.length ? carregadas.reduce((soma, fonte) => soma + (fonte.data?.length ?? 0), 0) : null,
    parcial: fontes.some((fonte) => fonte.error),
    disponiveis: carregadas.length,
    totalFontes: fontes.length,
  };
}

export function mensagemAmigavelCentral(mensagem?: string) {
  if (mensagem?.startsWith("AMBIENTES_INDISPONIVEIS:")) return mensagem.slice("AMBIENTES_INDISPONIVEIS:".length);
  if (mensagem?.includes("42501")) return "Sua sessão não tem leitura autorizada para esta fila.";
  return "Não foi possível carregar esta fila agora. Tente novamente.";
}

const fontesCentral = ["ambiente", "suporte", "ouvir", "atividade"] as const;
type FonteCentral = typeof fontesCentral[number];

export function contarPendenciasPainel(
  registros: readonly { tipo: string; status: string }[],
  disponibilidade: Partial<Record<FonteCentral, boolean>>,
) {
  const pendentes = (registro: { status: string }) => ["em_validacao", "enviada", "pendente_validacao"].includes(registro.status);
  const fontes = fontesCentral.map((tipo) => ({
    tipo,
    disponivel: disponibilidade[tipo] === true,
    total: registros.filter((registro) => registro.tipo === tipo && pendentes(registro)).length,
  }));
  const disponiveis = fontes.filter((fonte) => fonte.disponivel);
  return {
    total: disponiveis.length ? disponiveis.reduce((soma, fonte) => soma + fonte.total, 0) : null,
    parcial: fontes.some((fonte) => !fonte.disponivel),
  };
}
