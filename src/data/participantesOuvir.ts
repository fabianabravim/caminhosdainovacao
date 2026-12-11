export type FormaRealizacaoOuvir = "individual" | "dupla";

export interface ConectorResponsavelOuvir {
  id: string;
  nome: string;
  nucleo: string;
  /** Autorização sem primeiro acesso não tem perfil Auth e só serve como snapshot informativo. */
  tipo?: "perfil" | "autorizacao";
}

export type IdentificacaoOuvir = Record<string, string>;

export const responsaveisOuvirKeys = [
  { id: "responsavel_1_id", nome: "responsavel_1_nome", nucleo: "responsavel_1_nucleo" },
  { id: "responsavel_2_id", nome: "responsavel_2_nome", nucleo: "responsavel_2_nucleo" },
] as const;

export function validarResponsaveisOuvir(identificacao: IdentificacaoOuvir) {
  const forma = identificacao["forma_realizacao"];
  if (forma !== "individual" && forma !== "dupla") {
    return "Selecione a forma de realização da entrevista.";
  }
  if (forma === "dupla") {
    const [primeiro, segundo] = responsaveisOuvirKeys.map(({ id }) => identificacao[id]?.trim() ?? "");
    if (!primeiro || !segundo) return "Selecione os dois Conectores responsáveis pela entrevista.";
    if (primeiro === segundo) return "Selecione dois Conectores diferentes para a entrevista em dupla.";
  }
  return undefined;
}

export function validarDisponibilidadeResponsaveisOuvir(
  identificacao: IdentificacaoOuvir,
  idsAtivosAutorizados: ReadonlySet<string>,
  identificacaoAnterior?: IdentificacaoOuvir,
) {
  const erroForma = validarResponsaveisOuvir(identificacao);
  if (erroForma || identificacao["forma_realizacao"] === "individual") return erroForma;
  const selecionados = responsaveisOuvirKeys.map(({ id }) => identificacao[id] ?? "");
  if (selecionados.every((id) => idsAtivosAutorizados.has(id))) return undefined;
  const historicoPreservado = identificacaoAnterior?.["forma_realizacao"] === "dupla" &&
    responsaveisOuvirKeys.every(({ id, nome, nucleo }) =>
      identificacao[id] === identificacaoAnterior[id] && Boolean(identificacaoAnterior[id]) &&
      Boolean(identificacaoAnterior[nome]?.trim()) && Boolean(identificacaoAnterior[nucleo]?.trim()),
    );
  return historicoPreservado ? undefined : "Selecione dois Conectores ativos e autorizados.";
}

export function alterarFormaRealizacaoOuvir(
  identificacao: IdentificacaoOuvir,
  forma: FormaRealizacaoOuvir | "",
): IdentificacaoOuvir {
  const atualizada: IdentificacaoOuvir = { ...identificacao, ["forma_realizacao"]: forma };
  if (forma !== "dupla") {
    for (const chave of responsaveisOuvirKeys) {
      atualizada[chave.id] = "";
      atualizada[chave.nome] = "";
      atualizada[chave.nucleo] = "";
    }
  }
  return atualizada;
}

export function rotuloConectorOuvir(conector: Pick<ConectorResponsavelOuvir, "nome" | "nucleo">) {
  return `${conector.nome} — Núcleo ${conector.nucleo}`;
}

