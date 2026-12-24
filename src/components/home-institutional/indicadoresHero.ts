/** Indicadores da faixa do herói da home pública: valores fixos, sem consulta ao banco. */
export interface IndicadorHero {
  id: "nucleos" | "conectores" | "municipios" | "movimentos";
  valor: number;
  rotulo: string;
}

/** Total de Núcleos Territoriais: fonte única para a faixa do herói e o glossário. */
export const TOTAL_NUCLEOS_TERRITORIAIS = 14;

export const INDICADORES_HERO: readonly IndicadorHero[] = [
  // Definido pela Coordenação.
  { id: "nucleos", valor: TOTAL_NUCLEOS_TERRITORIAIS, rotulo: "Núcleos Territoriais" },
  // Definido pela Coordenação.
  { id: "conectores", valor: 28, rotulo: "Conectores" },
  // Total de municípios do Espírito Santo.
  { id: "municipios", valor: 78, rotulo: "Municípios capixabas" },
  // Reconhecer, Ouvir, Traduzir e Articular.
  { id: "movimentos", valor: 4, rotulo: "Movimentos da ROTA" },
];
