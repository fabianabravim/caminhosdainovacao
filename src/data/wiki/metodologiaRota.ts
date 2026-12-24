import { dimensoes } from "@/components/home-institutional/dimensoes";
import { GLOSSARIO_HOME } from "@/components/home-institutional/glossarioHome";
import type { ArtigoWiki, SecaoWiki } from "./tipos";

/** Frase da descrição da página /rota-da-inovacao (Guia do Conector). */
export const DESCRICAO_GUIA_CONECTOR =
  "Reconhecer, Ouvir, Traduzir e Articular: quatro movimentos complementares para conectar pessoas, iniciativas e oportunidades nos territórios capixabas.";
/** Frase da prévia de compartilhamento da página /rota-da-inovacao. */
export const CHAMADA_GUIA_CONECTOR =
  "Conheça os quatro movimentos do Conector e fortaleça a inovação nos territórios capixabas.";

export const SECAO_METODOLOGIA_ROTA: SecaoWiki = {
  id: "metodologia-rota",
  titulo: "Metodologia ROTA",
  resumo: DESCRICAO_GUIA_CONECTOR,
  ordem: 2,
};

const primeiraFrase = (texto: string) => texto.slice(0, texto.indexOf(".") + 1);

export const ARTIGOS_METODOLOGIA_ROTA: readonly ArtigoWiki[] = [
  {
    id: "quatro-movimentos-do-conector",
    secaoId: "metodologia-rota",
    titulo: "Os quatro movimentos do Conector",
    resumo: CHAMADA_GUIA_CONECTOR,
    ordem: 1,
    atualizadoEm: "2026-12-21",
    blocos: [
      { tipo: "paragrafo", texto: DESCRICAO_GUIA_CONECTOR },
      // Mesmos textos da seção #jornada da home e da página /rota-da-inovacao.
      ...dimensoes.flatMap((movimento) => [
        { tipo: "subtitulo" as const, texto: movimento.nome },
        { tipo: "paragrafo" as const, texto: movimento.descricao },
      ]),
    ],
  },
  {
    id: "nucleo-territorial-e-conector",
    secaoId: "metodologia-rota",
    titulo: "Núcleo Territorial e Conector",
    resumo: primeiraFrase(GLOSSARIO_HOME[0]!.definicao),
    ordem: 2,
    atualizadoEm: "2026-12-21",
    // Definições do bloco "Para começar" da home (glossarioHome.ts).
    blocos: GLOSSARIO_HOME.flatMap((item) => [
      { tipo: "subtitulo" as const, texto: item.termo },
      { tipo: "paragrafo" as const, texto: item.definicao },
    ]),
  },
];
