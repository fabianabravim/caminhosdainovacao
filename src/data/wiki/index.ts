import { ARTIGOS_CONCEITOS_DE_INOVACAO, SECAO_CONCEITOS_DE_INOVACAO } from "./conceitosDeInovacao";
import { ARTIGOS_CONHECIMENTO_COLABORATIVO, SECAO_CONHECIMENTO_COLABORATIVO } from "./conhecimentoColaborativo";
import { ARTIGOS_MATERIAIS_DE_REFERENCIA, SECAO_MATERIAIS_DE_REFERENCIA } from "./materiaisDeReferencia";
import { ARTIGOS_METODOLOGIA_ROTA, SECAO_METODOLOGIA_ROTA } from "./metodologiaRota";
import type { ArtigoWiki, BlocoWiki, SecaoWiki } from "./tipos";

export type { ArtigoWiki, BlocoWiki, IdSecaoWiki, ItemListaWiki, SecaoWiki } from "./tipos";

const SECOES: readonly SecaoWiki[] = [
  SECAO_CONCEITOS_DE_INOVACAO,
  SECAO_METODOLOGIA_ROTA,
  SECAO_MATERIAIS_DE_REFERENCIA,
  SECAO_CONHECIMENTO_COLABORATIVO,
];

const ARTIGOS: readonly ArtigoWiki[] = [
  ...ARTIGOS_CONCEITOS_DE_INOVACAO,
  ...ARTIGOS_METODOLOGIA_ROTA,
  ...ARTIGOS_MATERIAIS_DE_REFERENCIA,
  ...ARTIGOS_CONHECIMENTO_COLABORATIVO,
];

/** Identificador válido de seção/artigo na URL: minúsculas, números e hífens. */
export const PARAMETRO_WIKI_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const porOrdem = <T extends { ordem: number }>(a: T, b: T) => a.ordem - b.ordem;

export function listarSecoes(): SecaoWiki[] {
  return [...SECOES].sort(porOrdem);
}

export function obterSecao(id: string | undefined): SecaoWiki | undefined {
  if (!id || !PARAMETRO_WIKI_VALIDO.test(id)) return undefined;
  return SECOES.find((secao) => secao.id === id);
}

export function listarArtigos(secaoId: string): ArtigoWiki[] {
  return ARTIGOS.filter((artigo) => artigo.secaoId === secaoId).sort(porOrdem);
}

export function obterArtigo(secaoId: string | undefined, artigoId: string | undefined): ArtigoWiki | undefined {
  if (!obterSecao(secaoId) || !artigoId || !PARAMETRO_WIKI_VALIDO.test(artigoId)) return undefined;
  return ARTIGOS.find((artigo) => artigo.secaoId === secaoId && artigo.id === artigoId);
}

export function artigosVizinhos(artigo: ArtigoWiki): { anterior: ArtigoWiki | undefined; proximo: ArtigoWiki | undefined } {
  const lista = listarArtigos(artigo.secaoId);
  const indice = lista.findIndex((item) => item.id === artigo.id);
  return { anterior: lista[indice - 1], proximo: indice >= 0 ? lista[indice + 1] : undefined };
}

/** Minúsculas e sem acentos, para comparar termos de busca. */
export function normalizarTextoWiki(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
}

export function textosDoBloco(bloco: BlocoWiki): string[] {
  switch (bloco.tipo) {
    case "lista":
      return bloco.itens.flatMap((item) => (item.termo ? [item.termo, item.texto] : [item.texto]));
    case "link":
      return bloco.rotulo ? [bloco.rotulo, bloco.texto] : [bloco.texto];
    default:
      return [bloco.texto];
  }
}

export interface ResultadoBuscaWiki {
  artigo: ArtigoWiki;
  secao: SecaoWiki;
  trecho: string;
}

function recortarTrecho(texto: string, posicao: number, tamanho: number) {
  const raio = 70;
  const inicio = Math.max(0, posicao - raio);
  const fim = Math.min(texto.length, posicao + tamanho + raio);
  return `${inicio > 0 ? "…" : ""}${texto.slice(inicio, fim).trim()}${fim < texto.length ? "…" : ""}`;
}

/** Busca simples em título, resumo e texto dos blocos, sem acentos e sem diferenciar maiúsculas. */
export function buscarNaWiki(termo: string): ResultadoBuscaWiki[] {
  const consulta = normalizarTextoWiki(termo.trim());
  if (!consulta) return [];
  const resultados: ResultadoBuscaWiki[] = [];
  for (const secao of listarSecoes()) {
    for (const artigo of listarArtigos(secao.id)) {
      const textos = [artigo.titulo, artigo.resumo, ...artigo.blocos.flatMap(textosDoBloco)];
      const encontrado = textos.find((texto) => normalizarTextoWiki(texto).includes(consulta));
      if (!encontrado) continue;
      // A normalização NFD sem diacríticos preserva o comprimento em português (uma letra por letra).
      const posicao = normalizarTextoWiki(encontrado).indexOf(consulta);
      const trecho = encontrado === artigo.titulo ? artigo.resumo : recortarTrecho(encontrado, posicao, consulta.length);
      resultados.push({ artigo, secao, trecho });
    }
  }
  return resultados;
}

/** "2026-12-21" → "21/12/2026". */
export function formatarDataWiki(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}
