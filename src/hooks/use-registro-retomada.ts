import { useRef } from "react";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import type { AtividadeRegistrada } from "@/types";

export type EstadoRetomada =
  | { estado: "novo" }
  | { estado: "carregando" }
  | { estado: "pronto"; rascunho: AtividadeRegistrada }
  | { estado: "indisponivel" };

/** Status em que o autor pode continuar o registro, como em Minhas atividades. */
const statusRetomaveis = new Set(["rascunho", "ajustes_solicitados"]);

/**
 * Localiza, entre as atividades já carregadas do Conector, o registro indicado
 * pelo id da rota para retomar rascunho ou ajustes da missão informada.
 * Depois de encontrado, o registro fica fixo: salvar ou enviar muda o status
 * dele no contexto, mas o formulário aberto (e a confirmação) não pode sumir.
 */
export function useRegistroRetomada(id: string | undefined, missaoId: string): EstadoRetomada {
  const { atividades, atividadesCarregadas, perfil } = useMeuNucleo();
  const encontrado = useRef<AtividadeRegistrada | null>(null);
  if (!id) return { estado: "novo" };
  if (encontrado.current?.id === id) return { estado: "pronto", rascunho: encontrado.current };
  const rascunho = atividades.find((atividade) => atividade.id === id);
  if (rascunho && rascunho.conectorId === perfil.userId && rascunho.missaoId === missaoId && statusRetomaveis.has(rascunho.status)) {
    encontrado.current = rascunho;
    return { estado: "pronto", rascunho };
  }
  return atividadesCarregadas === false ? { estado: "carregando" } : { estado: "indisponivel" };
}
