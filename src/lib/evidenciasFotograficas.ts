export const BUCKET_EVIDENCIAS = "evidencias-fotograficas";
export const MAX_FOTOS = 10;
export const MAX_BYTES_FOTO = 2_000_000;
export const MAX_DIMENSAO_FOTO = 2048;
export const MAX_FONTE_FOTO = 500;
export const ACEITAR_FOTOS = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

export interface EvidenciaFotografica {
  id: string;
  caminho: string;
  fonte: string;
  url?: string;
}

export interface FotoFormulario {
  chave: string;
  fonte: string;
  arquivo?: File;
  evidencia?: EvidenciaFotografica;
}

export function erroEvidencias(fotos: readonly FotoFormulario[], enviar: boolean, exigirFonte: boolean, exigirFoto = true) {
  if (fotos.length > MAX_FOTOS) return "Inclua no máximo dez fotos.";
  if (enviar && exigirFoto && fotos.length === 0) return "Inclua pelo menos uma foto para salvar ou enviar o cadastro.";
  if (exigirFonte && fotos.some((foto) => !foto.fonte.trim())) {
    return "Identifique a fonte de cada imagem antes de salvar.";
  }
  return undefined;
}

export function dimensoesFoto(largura: number, altura: number) {
  const proporcao = Math.min(1, MAX_DIMENSAO_FOTO / Math.max(largura, altura));
  return {
    largura: Math.max(1, Math.round(largura * proporcao)),
    altura: Math.max(1, Math.round(altura * proporcao)),
  };
}
