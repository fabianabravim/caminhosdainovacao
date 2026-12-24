/** Tipos da Wiki da Inovação (versão 1: conteúdo no código, edição por código, sem banco). */

export type IdSecaoWiki = "conceitos-de-inovacao" | "metodologia-rota" | "materiais-de-referencia" | "conhecimento-colaborativo";

export interface SecaoWiki {
  id: IdSecaoWiki;
  titulo: string;
  resumo: string;
  ordem: number;
  emBreve?: boolean;
  /** Texto exibido no lugar da lista de artigos quando a seção está "em breve". */
  avisoEmBreve?: string;
}

export interface ItemListaWiki {
  /** Termo em destaque (opcional). */
  termo?: string;
  texto: string;
}

export type BlocoWiki =
  | { tipo: "paragrafo"; texto: string }
  | { tipo: "subtitulo"; texto: string }
  | { tipo: "lista"; itens: readonly ItemListaWiki[] }
  | { tipo: "destaque"; texto: string }
  /** Link externo; sem url válida, o texto é exibido sem link. */
  | { tipo: "link"; rotulo?: string; texto: string; url?: string };

export interface ArtigoWiki {
  id: string;
  secaoId: IdSecaoWiki;
  titulo: string;
  resumo: string;
  ordem: number;
  /** Data ISO (AAAA-MM-DD). */
  atualizadoEm: string;
  blocos: readonly BlocoWiki[];
}
