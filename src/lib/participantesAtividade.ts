import { z } from "zod";

export const identificacaoConector = z.object({
  id: z.string(), nome: z.string(), nucleo: z.string(),
});
export type IdentificacaoConector = z.infer<typeof identificacaoConector>;
export type FormaRealizacao = "individual" | "dupla";
export type SelecaoParticipantes = { forma: FormaRealizacao | ""; participantesIds?: string[]; participanteId?: string };
export const selecaoInicial: SelecaoParticipantes = { forma: "", participantesIds: [] };
export const idsDaSelecao = (valor: SelecaoParticipantes) => valor.participantesIds ?? (valor.participanteId ? [valor.participanteId] : []);

export const diretorioParticipantes = z.object({
  responsavel: identificacaoConector,
  opcoes: z.array(identificacaoConector),
});

const cadastroParticipantes = z.object({ responsavel: identificacaoConector.optional(), participante: identificacaoConector.nullable().optional(), participantes: z.array(identificacaoConector).optional() });

export function lerParticipantes(valor: unknown) {
  const resultado = cadastroParticipantes.safeParse(valor);
  if (!resultado.success) return null;
  const responsavel = resultado.data.responsavel ?? resultado.data.participantes?.[0];
  const todos = resultado.data.participantes?.length ? resultado.data.participantes : [resultado.data.responsavel, resultado.data.participante].filter((item): item is IdentificacaoConector => Boolean(item));
  return { responsavel, participante: todos.find((item) => item.id !== responsavel?.id) ?? null, participantes: todos };
}

export function nomeConector({ nome, nucleo }: IdentificacaoConector) {
  const territorio = nucleo.trim().replace(/^(?:N[uú]cleo(?:\s+|$))+/iu, "");
  return `${nome.trim()} — Núcleo${territorio ? ` ${territorio}` : ""}`;
}

const ordenar = new Intl.Collator("pt-BR", { sensitivity: "base" });

export function listarConectoresParticipantes(opcoes: IdentificacaoConector[], responsavelId: string) {
  return opcoes
    .filter((opcao) => opcao.id !== responsavelId)
    .sort((a, b) => ordenar.compare(a.nome, b.nome) || ordenar.compare(a.nucleo, b.nucleo));
}

export function idsParticipantesAtividade(identificacao: unknown, participanteId?: string | null, adicionais?: readonly string[] | null, autorId?: string) {
  const snapshot = lerParticipantes(identificacao)?.participantes ?? [];
  const idsSnapshot = snapshot.map(({ id }) => id).filter((id) => id !== autorId);
  const ids = [...idsSnapshot, ...(participanteId ? [participanteId] : []), ...(adicionais ?? [])].filter((id) => id !== autorId);
  return [...new Set(ids)];
}

export function selecaoParticipantesDeRegistro(forma: FormaRealizacao | "" | null | undefined, identificacao: unknown, participanteId?: string | null, adicionais?: readonly string[] | null, autorId?: string): SelecaoParticipantes {
  return { forma: forma ?? "", participantesIds: idsParticipantesAtividade(identificacao, participanteId, adicionais, autorId) };
}

export function conhecidosParticipantesDeRegistro(identificacao: unknown): IdentificacaoConector[] {
  return lerParticipantes(identificacao)?.participantes ?? [];
}

export function erroParticipantes(valor: SelecaoParticipantes, autorId?: string) {
  const { forma } = valor;
  const ids = idsDaSelecao(valor);
  if (!forma) return "Selecione a forma de realização.";
  if (forma === "individual" && ids.length) return "Atividades individuais devem conter apenas o responsável.";
  if (forma === "dupla" && !ids.length) return "Adicione ao menos um outro Conector à atividade.";
  if (ids.length > 4) return "Uma atividade pode ter no máximo 5 Conectores participantes, incluindo quem cadastra.";
  if (new Set(ids).size !== ids.length) return "Selecione cada Conector uma única vez.";
  if (autorId && ids.includes(autorId)) return "Quem cadastra a atividade já participa dela. Selecione apenas os outros Conectores.";
  return undefined;
}
