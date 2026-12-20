export type FormaRealizacaoOuvir = "individual" | "dupla";

export interface ConectorResponsavelOuvir {
  id: string;
  nome: string;
  nucleo: string;
  tipo?: "perfil" | "autorizacao";
}

export type IdentificacaoOuvir = Record<string, string>;
export type ParticipanteOuvir = { id: string; nome: string; nucleo: string };

const mensagens = {
  forma: "Selecione a forma de realização da entrevista: Individual ou Com outros Conectores.",
  peloMenosUm: "Adicione ao menos um outro Conector à entrevista.",
  maximo: "Uma entrevista pode ter no máximo 5 Conectores participantes, incluindo quem cadastra.",
  repetido: "Selecione cada Conector uma única vez.",
  autor: "Quem cadastra a entrevista já participa dela. Selecione apenas os outros Conectores.",
  ativo: "Um dos Conectores selecionados não está ativo e autorizado.",
} as const;

export function idsParticipantesOuvir(identificacao: unknown, autorId?: string): string[] {
  if (!identificacao || typeof identificacao !== "object" || Array.isArray(identificacao)) return [];
  const dados = identificacao as Record<string, unknown>;
  const participantes = dados["participantes"];
  if (Array.isArray(participantes)) {
    return participantes.flatMap((item) => {
      if (!item || typeof item !== "object" || typeof (item as { id?: unknown }).id !== "string") return [];
      const id = (item as { id: string }).id;
      return id && id !== autorId ? [id] : [];
    });
  }
  return [dados["responsavel_1_id"], dados["responsavel_2_id"]]
    .filter((id): id is string => typeof id === "string" && Boolean(id) && id !== autorId);
}

export function listaParticipantesOuvir(identificacao: unknown, autorId?: string): ParticipanteOuvir[] {
  if (!identificacao || typeof identificacao !== "object" || Array.isArray(identificacao)) return [];
  const dados = identificacao as Record<string, unknown>;
  if (Array.isArray(dados["participantes"])) {
    const participantes = dados["participantes"].flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const participante = item as Record<string, unknown>;
      if (typeof participante["id"] !== "string" || typeof participante["nome"] !== "string" || typeof participante["nucleo"] !== "string") return [];
      return [{ id: participante["id"], nome: participante["nome"], nucleo: participante["nucleo"] }];
    });
    if (!autorId) return participantes;
    return [...participantes.filter(({ id }) => id === autorId), ...participantes.filter(({ id }) => id !== autorId)];
  }
  return [1, 2].flatMap((indice) => {
    const id = dados[`responsavel_${indice}_id`];
    const nome = dados[`responsavel_${indice}_nome`];
    const nucleo = dados[`responsavel_${indice}_nucleo`];
    if (typeof id !== "string" || typeof nome !== "string" || typeof nucleo !== "string") return [];
    if (indice === 2 && dados["forma_realizacao"] !== "dupla") return [];
    return [{ id, nome, nucleo }];
  });
}

/** Resposta anterior convertida em estado de formulário; snapshots nunca são reenviados. */
export function normalizarIdentificacaoOuvir(identificacao: unknown): IdentificacaoOuvir {
  if (!identificacao || typeof identificacao !== "object" || Array.isArray(identificacao)) return {};
  return Object.fromEntries(Object.entries(identificacao as Record<string, unknown>).filter(([chave, valor]) =>
    typeof valor === "string" && chave !== "responsavel_1_id" && chave !== "responsavel_1_nome" && chave !== "responsavel_1_nucleo"
      && chave !== "responsavel_2_id" && chave !== "responsavel_2_nome" && chave !== "responsavel_2_nucleo"
      && chave !== "participantes" && chave !== "participantes_ids",
  )) as IdentificacaoOuvir;
}

/** Gera o payload novo sem os campos legados; a trigger grava os snapshots compatíveis. */
export function identificacaoParaSalvarOuvir(
  identificacao: Record<string, unknown>,
  participantesIds: readonly string[],
): Record<string, unknown> {
  const resultado: Record<string, unknown> = { ...normalizarIdentificacaoOuvir(identificacao) };
  if (resultado["forma_realizacao"] === "dupla") resultado["participantes_ids"] = [...participantesIds];
  else delete resultado["participantes_ids"];
  return resultado;
}

/**
 * Identificação recebida pelo servidor antes de validar e gravar. "participantes" é o
 * snapshot que o banco grava (array de {id, nome, nucleo}); o cliente nunca o regrava.
 * Se um cliente desatualizado o reenviar sem "participantes_ids", os ids dos outros
 * Conectores são extraídos dele para que o gatilho continue recebendo a entrada correta.
 * Uma string legada com o mesmo nome é apenas descartada.
 */
export function identificacaoRecebidaOuvir(identificacao: Record<string, unknown>, autorId?: string): Record<string, unknown> {
  const { participantes, ...resto } = identificacao;
  if (Array.isArray(participantes) && !Object.prototype.hasOwnProperty.call(resto, "participantes_ids") && resto["forma_realizacao"] === "dupla") {
    resto["participantes_ids"] = idsParticipantesOuvir({ participantes }, autorId);
  }
  return resto;
}

export function validarResponsaveisOuvir(
  identificacao: Record<string, unknown>,
  autorId?: string,
  participantesIds = idsParticipantesOuvir(identificacao, autorId),
) {
  const forma = identificacao["forma_realizacao"];
  if (forma !== "individual" && forma !== "dupla") return mensagens.forma;
  if (forma === "individual") return participantesIds.length ? mensagens.forma : undefined;
  if (!participantesIds.length) return mensagens.peloMenosUm;
  if (participantesIds.length > 4) return mensagens.maximo;
  if (new Set(participantesIds).size !== participantesIds.length) return mensagens.repetido;
  if (autorId && participantesIds.includes(autorId)) return mensagens.autor;
  return undefined;
}

export function validarDisponibilidadeResponsaveisOuvir(
  identificacao: Record<string, unknown>,
  idsAtivosAutorizados: ReadonlySet<string>,
  autorId?: string,
  participantesIds = idsParticipantesOuvir(identificacao, autorId),
) {
  const erro = validarResponsaveisOuvir(identificacao, autorId, participantesIds);
  if (erro) return erro;
  if (identificacao["forma_realizacao"] === "individual") return undefined;
  return participantesIds.every((id) => idsAtivosAutorizados.has(id)) ? undefined : mensagens.ativo;
}

export function rotuloConectorOuvir(conector: Pick<ConectorResponsavelOuvir, "nome" | "nucleo">) {
  return `${conector.nome} — Núcleo ${conector.nucleo}`;
}
