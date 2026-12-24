import type { ArtigoWiki, SecaoWiki } from "./tipos";

export const SECAO_CONHECIMENTO_COLABORATIVO: SecaoWiki = {
  id: "conhecimento-colaborativo",
  titulo: "Conhecimento colaborativo",
  // Texto do cartão "Wiki da Inovação" da página /rota-da-inovacao.
  resumo: "Um espaço para apoiar os Conectores e ampliar o acesso ao conhecimento produzido ao longo da jornada.",
  ordem: 4,
  emBreve: true,
  avisoEmBreve: "Em breve, esta seção será um espaço de contribuições dos Conectores.",
};

export const ARTIGOS_CONHECIMENTO_COLABORATIVO: readonly ArtigoWiki[] = [];
