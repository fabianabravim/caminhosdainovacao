/**
 * Metas globais de compartilhamento (Open Graph/Twitter) e ícones do site, usadas no head do
 * __root.tsx. Valem como padrão: uma rota que define a mesma meta (name/property) prevalece.
 * As URLs de imagem são absolutas porque os rastreadores de redes sociais não resolvem caminhos relativos.
 */
export const URL_SITE = "https://caminhosdainovacao.vercel.app/";
export const URL_IMAGEM_COMPARTILHAMENTO = `${URL_SITE}og-rota.png`;
export const COR_TEMA = "#3E1868";

export const META_COMPARTILHAMENTO = [
  { property: "og:site_name", content: "Caminhos da Inovação" },
  { property: "og:locale", content: "pt_BR" },
  { property: "og:url", content: URL_SITE },
  { property: "og:image", content: URL_IMAGEM_COMPARTILHAMENTO },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: "Logo ROTA da Inovação — Caminhos da Inovação" },
  { name: "twitter:image", content: URL_IMAGEM_COMPARTILHAMENTO },
] as const;

export const LINKS_ICONES = [
  { rel: "icon", href: "/favicon.ico", sizes: "any" },
  { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
] as const;
