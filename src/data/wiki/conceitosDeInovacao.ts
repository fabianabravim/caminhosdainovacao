import {
  CONCEITOS_INOVACAO,
  DEFINICAO_INOVACAO,
  LEGENDA_INOVACAO,
  TITULO_DESDOBRAMENTOS_INOVACAO,
} from "@/components/home-institutional/conceitosInovacao";
import type { ArtigoWiki, SecaoWiki } from "./tipos";

/** Textos copiados da seção "O que é inovação?" da home pública (mesmas constantes). */
export const SECAO_CONCEITOS_DE_INOVACAO: SecaoWiki = {
  id: "conceitos-de-inovacao",
  titulo: "Conceitos de inovação",
  resumo: LEGENDA_INOVACAO,
  ordem: 1,
};

export const ARTIGOS_CONCEITOS_DE_INOVACAO: readonly ArtigoWiki[] = [
  {
    id: "o-que-e-inovacao",
    secaoId: "conceitos-de-inovacao",
    titulo: "O que é inovação?",
    resumo: DEFINICAO_INOVACAO.slice(0, DEFINICAO_INOVACAO.indexOf(".") + 1),
    ordem: 1,
    atualizadoEm: "2026-12-21",
    blocos: [
      { tipo: "paragrafo", texto: DEFINICAO_INOVACAO },
      { tipo: "destaque", texto: LEGENDA_INOVACAO },
      { tipo: "subtitulo", texto: TITULO_DESDOBRAMENTOS_INOVACAO },
      { tipo: "lista", itens: CONCEITOS_INOVACAO.map(({ titulo, texto }) => ({ termo: titulo, texto })) },
    ],
  },
];
