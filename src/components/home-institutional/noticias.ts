export interface Noticia {
  id: string;
  titulo: string;
  resumo: string;
  data: string;
  fonte: string;
  fonteCurta?: string;
  categoria: string;
  territorio: string;
  imagem?: { src: string; alt: string; credito: string };
  creditos: string;
  url: string;
  destaque: boolean;
}

const publicacoes: Noticia[] = [{
  id: "inovacao-serra-mapeamento-estadual",
  titulo: "Inovação na Serra ganha destaque em projeto de mapeamento estadual",
  resumo: "Pesquisadores do IJSN visitaram a Serra para conhecer iniciativas locais de inovação, como o InovaSerra, contribuindo para o mapeamento do ecossistema capixaba de ciência, tecnologia e inovação.",
  data: "2026-11-17",
  fonte: "Prefeitura Municipal da Serra — Secretaria de Inovação, Ciência e Tecnologia (SEICIT)",
  fonteCurta: "Prefeitura Municipal da Serra",
  categoria: "Na mídia",
  territorio: "Serra e Fundão",
  imagem: {
    src: "/images/na-midia/serra-inovacao.jpg",
    alt: "Participantes reunidos em torno de uma mesa durante encontro sobre inovação na Serra.",
    credito: "Foto: Djeisan Maria",
  },
  creditos: "Texto e fotografia: Djeisan Maria.",
  url: "https://www.serra.es.gov.br/noticias/inovacao-na-serra-ganha-destaque-em-projeto-de-mapeamento-estadual",
  destaque: true,
}];

export const noticias = [...publicacoes].sort(
  (a, b) => Number(b.destaque) - Number(a.destaque) || b.data.localeCompare(a.data),
);
