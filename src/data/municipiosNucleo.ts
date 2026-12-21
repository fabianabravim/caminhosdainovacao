import { nucleos } from "@/data/nucleos";
import { referenciaDoNucleo } from "@/data/territorios.config";
import { municipiosES } from "@/lib/municipiosES";

/** Municípios de referência publicados para cada Núcleo Territorial. */
export function municipiosDoNucleo(nucleoId: string): string[] {
  return [...referenciaDoNucleo(nucleoId).municipios].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function municipioPertenceAoNucleo(municipio: string, nucleoId: string): boolean {
  return municipiosDoNucleo(nucleoId).includes(municipio.trim());
}

/** Núcleo Territorial do catálogo ao qual o município pertence, ou null se nenhum. */
export function nucleoDoMunicipio(municipio: string): string | null {
  return nucleos.find(({ id }) => municipioPertenceAoNucleo(municipio, id))?.id ?? null;
}

/** Campo de município da identificação de cada instrumento do OUVIR. */
export function campoMunicipioOuvir(instrumento: string) {
  return instrumento === "setor_produtivo" ? "municipio_sede" : "municipio";
}

/**
 * Município aceito para uma entrevista do OUVIR: sem Núcleo (conta de teste) ou no
 * instrumento de Instituições de Pesquisa vale qualquer município do ES; nos demais,
 * só os municípios do Núcleo.
 */
export function municipioValidoOuvir(municipio: string, nucleoId: string | null, instrumento: string): boolean {
  return !nucleoId || instrumento === "instituicoes_pesquisa_inovacao"
    ? municipiosES.some(({ nome }) => nome === municipio)
    : municipioPertenceAoNucleo(municipio, nucleoId);
}

type EntrevistaComMunicipioLegado = { instrumento: string; nucleo_id: string | null; status: string };

/** Só rascunhos e entrevistas em ajustes do mesmo instrumento e Núcleo podem manter um município legado. */
export function entrevistaRetomavelComMunicipioLegado(entrevista: EntrevistaComMunicipioLegado, instrumento: string, nucleoId: string | null) {
  return entrevista.instrumento === instrumento && entrevista.nucleo_id === nucleoId
    && ["rascunho", "ajustes_solicitados"].includes(entrevista.status);
}

/**
 * Ao salvar o rascunho, um município que deixou de pertencer ao Núcleo é preservado
 * quando é exatamente o que já estava gravado na versão atual da entrevista. O envio
 * continua exigindo um município da lista atual.
 */
export function municipioLegadoPreservadoOuvir({ municipio, instrumento, nucleoId, entrevistaAtual, identificacaoAtual }: {
  municipio: string;
  instrumento: string;
  nucleoId: string | null;
  entrevistaAtual: EntrevistaComMunicipioLegado | null | undefined;
  identificacaoAtual: unknown;
}): boolean {
  if (!municipio || !entrevistaAtual || !entrevistaRetomavelComMunicipioLegado(entrevistaAtual, instrumento, nucleoId)) return false;
  if (!identificacaoAtual || typeof identificacaoAtual !== "object" || Array.isArray(identificacaoAtual)) return false;
  return (identificacaoAtual as Record<string, unknown>)[campoMunicipioOuvir(instrumento)] === municipio;
}

/**
 * Chips de município do cabeçalho do Perfil Territorial. Devolve [] quando o Núcleo tem um só
 * município com o mesmo nome do Núcleo (o chip só repetiria o título) e null quando a composição
 * ainda não foi publicada (o cabeçalho mostra a nota de incorporação).
 */
export function municipiosParaChips(nomeNucleo: string, municipios: string[]): string[] | null {
  if (!municipios.length) return null;
  const [unico] = municipios;
  const mesmoNome = municipios.length === 1 && unico !== undefined
    && unico.trim().localeCompare(nomeNucleo.trim(), "pt-BR", { sensitivity: "base" }) === 0;
  return mesmoNome ? [] : municipios;
}
