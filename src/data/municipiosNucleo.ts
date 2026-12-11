import { referenciaDoNucleo } from "@/data/territorios.config";

/** Municípios de referência publicados para cada Núcleo Territorial. */
export function municipiosDoNucleo(nucleoId: string): string[] {
  return [...referenciaDoNucleo(nucleoId).municipios].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function municipioPertenceAoNucleo(municipio: string, nucleoId: string): boolean {
  return municipiosDoNucleo(nucleoId).includes(municipio.trim());
}
