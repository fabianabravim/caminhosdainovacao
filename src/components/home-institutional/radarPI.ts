/**
 * Indicações Geográficas do Espírito Santo exibidas na home pública, conforme o Radar Tecnológico
 * do INPI. Fonte única; usar somente estes dados, sem acrescentar números, tendências ou
 * interpretação. As IGs não são ligadas a Núcleos e a data de corte das IGs não é exibida
 * (o estudo cita meses diferentes em trechos distintos).
 */
export interface FonteRadarPI {
  texto: string;
  /** Opcional: preenchido, a fonte vira link externo; vazio, só texto. */
  url?: string;
}

export type TipoIndicacaoGeografica = "Indicação de Procedência" | "Denominação de Origem";

/** Chave do ícone ilustrativo do produto; o componente da seção mapeia cada chave para um ícone. */
export type IconeIndicacaoGeografica = "panela" | "pedra" | "planta" | "raiz" | "carne" | "cafe" | "pimenta" | "grao";

/** Imagem opcional da IG: só arquivo local (public/ ou import), com texto alternativo e crédito. */
export interface ImagemIndicacaoGeografica {
  src: string;
  alt: string;
  credito: string;
}

export interface IndicacaoGeografica {
  nome: string;
  produto: string;
  tipo: TipoIndicacaoGeografica;
  ano: number;
  icone: IconeIndicacaoGeografica;
  /** Vazio: o cartão mostra o ícone. Preenchida, exige alt e crédito (ver imagemIndicacaoValida). */
  imagem?: ImagemIndicacaoGeografica;
}

export const FONTE_RADAR_PI: FonteRadarPI = {
  texto: "INPI — Radar Tecnológico: Utilização do sistema de PI por depositantes do Espírito Santo (julho de 2026)",
  url: "",
};

/** Indicações Geográficas reconhecidas pelo INPI (nome — produto — tipo — ano do registro). */
export const INDICACOES_GEOGRAFICAS_ES: readonly IndicacaoGeografica[] = [
  { nome: "Goiabeiras", produto: "Panelas de barro", tipo: "Indicação de Procedência", ano: 2011, icone: "panela" },
  { nome: "Cachoeiro de Itapemirim", produto: "Mármore", tipo: "Indicação de Procedência", ano: 2012, icone: "pedra" },
  { nome: "Linhares", produto: "Cacau em amêndoas", tipo: "Indicação de Procedência", ano: 2012, icone: "planta" },
  { nome: "Região São Bento de Urânia", produto: "Inhame", tipo: "Indicação de Procedência", ano: 2016, icone: "raiz" },
  { nome: "Venda Nova do Imigrante", produto: "Socol", tipo: "Indicação de Procedência", ano: 2018, icone: "carne" },
  { nome: "Caparaó", produto: "Café", tipo: "Denominação de Origem", ano: 2021, icone: "cafe" },
  { nome: "Montanhas do Espírito Santo", produto: "Café", tipo: "Denominação de Origem", ano: 2021, icone: "cafe" },
  { nome: "Espírito Santo", produto: "Café conilon", tipo: "Indicação de Procedência", ano: 2021, icone: "cafe" },
  { nome: "Espírito Santo", produto: "Pimenta-do-reino", tipo: "Indicação de Procedência", ano: 2022, icone: "pimenta" },
  { nome: "São Mateus", produto: "Pimenta-rosa", tipo: "Indicação de Procedência", ano: 2023, icone: "pimenta" },
  { nome: "Sapê do Norte", produto: "Beiju", tipo: "Indicação de Procedência", ano: 2024, icone: "grao" },
];

/** Texto de apresentação das IGs (home pública e Wiki da Inovação). */
export const TEXTO_INDICACOES_GEOGRAFICAS =
  "As Indicações Geográficas valorizam produtos associados à origem e à identidade de um território. Esse reconhecimento contribui para preservar tradições, fortalecer produtores e ampliar oportunidades de desenvolvimento regional.";

/** Subtítulo da seção das IGs na home pública. */
export const SUBTITULO_INDICACOES_GEOGRAFICAS = "Produtos e territórios capixabas com Indicação Geográfica reconhecida pelo INPI.";

/** Título do cartão das IGs na home pública. */
export const TITULO_CARTAO_INDICACOES_GEOGRAFICAS = "Indicações Geográficas Registradas";

/** Dado do estudo: quantas das IGs da lista são de alimentos. */
export const IGS_DE_ALIMENTOS = 9;

export function resumoIndicacoesGeograficas(
  lista: readonly IndicacaoGeografica[] = INDICACOES_GEOGRAFICAS_ES,
  alimentos: number = IGS_DE_ALIMENTOS,
) {
  const procedencia = lista.filter(({ tipo }) => tipo === "Indicação de Procedência").length;
  const origem = lista.filter(({ tipo }) => tipo === "Denominação de Origem").length;
  return {
    total: lista.length,
    procedencia,
    origem,
    alimentos,
    texto: `${lista.length} reconhecidas pelo INPI — ${procedencia} indicações de procedência e ${origem} denominações de origem; ${alimentos} das ${lista.length} são de alimentos`,
  };
}

/** Imagem só é usada se tiver src, texto alternativo e crédito preenchidos. */
export function imagemIndicacaoValida(imagem: ImagemIndicacaoGeografica | undefined): imagem is ImagemIndicacaoGeografica {
  return Boolean(imagem?.src.trim() && imagem.alt.trim() && imagem.credito.trim());
}
