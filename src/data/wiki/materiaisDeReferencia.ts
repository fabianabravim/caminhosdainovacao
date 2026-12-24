import {
  FONTE_RADAR_PI,
  INDICACOES_GEOGRAFICAS_ES,
  SUBTITULO_INDICACOES_GEOGRAFICAS,
  TEXTO_INDICACOES_GEOGRAFICAS,
  TITULO_CARTAO_INDICACOES_GEOGRAFICAS,
  resumoIndicacoesGeograficas,
} from "@/components/home-institutional/radarPI";
import type { ArtigoWiki, BlocoWiki, SecaoWiki } from "./tipos";

/** Dados do Radar do INPI já usados na home (radarPI.ts), sem acrescentar números. */
export const SECAO_MATERIAIS_DE_REFERENCIA: SecaoWiki = {
  id: "materiais-de-referencia",
  titulo: "Materiais de referência",
  resumo: SUBTITULO_INDICACOES_GEOGRAFICAS,
  ordem: 3,
};

const resumoIGs = resumoIndicacoesGeograficas();
const urlFonte = FONTE_RADAR_PI.url?.trim();

const fonte: BlocoWiki = urlFonte
  ? { tipo: "link", rotulo: "Fonte", texto: FONTE_RADAR_PI.texto, url: urlFonte }
  : { tipo: "link", rotulo: "Fonte", texto: FONTE_RADAR_PI.texto };

export const ARTIGOS_MATERIAIS_DE_REFERENCIA: readonly ArtigoWiki[] = [
  {
    id: "radar-tecnologico-inpi-2026",
    secaoId: "materiais-de-referencia",
    titulo: "Radar Tecnológico do INPI: propriedade industrial no Espírito Santo (julho de 2026)",
    resumo: `${TITULO_CARTAO_INDICACOES_GEOGRAFICAS}: ${resumoIGs.texto}.`,
    ordem: 1,
    atualizadoEm: "2026-12-21",
    blocos: [
      fonte,
      { tipo: "paragrafo", texto: SUBTITULO_INDICACOES_GEOGRAFICAS },
      { tipo: "subtitulo", texto: TITULO_CARTAO_INDICACOES_GEOGRAFICAS },
      { tipo: "paragrafo", texto: TEXTO_INDICACOES_GEOGRAFICAS },
      { tipo: "destaque", texto: resumoIGs.texto },
      {
        tipo: "lista",
        itens: INDICACOES_GEOGRAFICAS_ES.map((ig) => ({ termo: ig.nome, texto: `${ig.produto} — ${ig.tipo}, ${ig.ano}` })),
      },
    ],
  },
];
