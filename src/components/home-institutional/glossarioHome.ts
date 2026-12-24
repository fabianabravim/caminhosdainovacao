import { TOTAL_NUCLEOS_TERRITORIAIS } from "./indicadoresHero";

/** Termo explicado no glossário curto da home pública (texto estático). */
export interface TermoGlossarioHome {
  id: "nucleo-territorial" | "conector";
  termo: string;
  definicao: string;
}

export const GLOSSARIO_HOME: readonly TermoGlossarioHome[] = [
  {
    id: "nucleo-territorial",
    termo: "Núcleo Territorial",
    definicao: `Cada um dos ${TOTAL_NUCLEOS_TERRITORIAIS} territórios em que o projeto organiza o Espírito Santo. Um Núcleo Territorial reúne municípios próximos e orienta o trabalho local.`,
  },
  {
    id: "conector",
    termo: "Conector",
    definicao:
      "Pessoa que atua em um Núcleo Territorial ligando pessoas, iniciativas e oportunidades de inovação do território, pelos quatro movimentos da ROTA: Reconhecer, Ouvir, Traduzir e Articular.",
  },
];
