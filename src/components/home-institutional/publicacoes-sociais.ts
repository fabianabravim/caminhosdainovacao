export interface PublicacaoSocial {
  plataforma: "instagram" | "youtube";
  url: string;
  imagem?: { src: string; alt: string };
  titulo?: string;
  descricao?: string;
  data?: string;
}

// Cadastre apenas links oficiais de publicações confirmadas.
export const publicacoesSociais: PublicacaoSocial[] = [
  { plataforma: "instagram", url: "https://www.instagram.com/p/Df7faFOhI3P/" },
];
