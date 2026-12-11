import type { Dimensao, DimensaoId } from "./types";

// Legacy identifiers are retained to preserve existing internal references.
export const dimensoes: Dimensao[] = [
  {
    id: "explorar",
    nome: "Reconhecer",
    icone: "R",
    descricao: "Explorar o território, identificar os atores e conhecer suas iniciativas.",
    colorVar: "var(--dim-explorar)",
  },
  {
    id: "descobrir",
    nome: "Ouvir",
    icone: "O",
    descricao: "Conhecer as percepções, experiências, necessidades e perspectivas dos atores.",
    colorVar: "var(--dim-descobrir)",
  },
  {
    id: "conectar",
    nome: "Traduzir",
    icone: "T",
    descricao:
      "Levar ao projeto as percepções e os conhecimentos do território, organizando e registrando as informações de forma clara e fiel.",
    colorVar: "var(--dim-conectar)",
  },
  {
    id: "transformar",
    nome: "Articular",
    icone: "A",
    descricao:
      "Aproximar o projeto dos atores do território e contribuir para sua mobilização, conforme as orientações da equipe responsável.",
    colorVar: "var(--dim-transformar)",
  },
];

export const dimensaoMap: Record<DimensaoId, Dimensao> = dimensoes.reduce(
  (acc, d) => ({ ...acc, [d.id]: d }),
  {} as Record<DimensaoId, Dimensao>,
);

export const progressoDimensoes: Record<DimensaoId, number> = {
  explorar: 86,
  conectar: 72,
  descobrir: 64,
  transformar: 41,
};
