import { z } from "zod";

export const identificacaoConector = z.object({
  id: z.string(), nome: z.string(), nucleo: z.string(),
});
export type IdentificacaoConector = z.infer<typeof identificacaoConector>;
export type FormaRealizacao = "individual" | "dupla";
export type SelecaoParticipantes = { forma: FormaRealizacao | ""; participanteId: string };
export const selecaoInicial: SelecaoParticipantes = { forma: "", participanteId: "" };

export const diretorioParticipantes = z.object({
  responsavel: identificacaoConector,
  opcoes: z.array(identificacaoConector),
});

const cadastroParticipantes = z.object({
  responsavel: identificacaoConector,
  participante: identificacaoConector.nullable(),
});

export function lerParticipantes(valor: unknown) {
  const resultado = cadastroParticipantes.safeParse(valor);
  return resultado.success ? resultado.data : null;
}

export function nomeConector({ nome, nucleo }: IdentificacaoConector) {
  const territorio = nucleo.trim().replace(/^(?:N[uú]cleo(?:\s+|$))+/iu, "");
  return `${nome.trim()} — Núcleo${territorio ? ` ${territorio}` : ""}`;
}

const normalizar = (valor: string) => valor.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();
const ordenar = new Intl.Collator("pt-BR", { sensitivity: "base" });

export function buscarConectores(opcoes: IdentificacaoConector[], responsavelId: string, busca: string) {
  return opcoes
    .filter((opcao) => opcao.id !== responsavelId && normalizar(nomeConector(opcao)).includes(normalizar(busca)))
    .sort((a, b) => ordenar.compare(a.nome, b.nome) || ordenar.compare(a.nucleo, b.nucleo));
}

export function erroParticipantes({ forma, participanteId }: SelecaoParticipantes) {
  if (!forma) return "Selecione a forma de realização.";
  if (forma === "dupla" && !participanteId) return "Selecione o segundo Conector.";
  return undefined;
}
