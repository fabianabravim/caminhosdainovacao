import { createContext, useContext } from "react";
import type { AtividadeRegistrada } from "@/types";

declare module "@tanstack/history" {
  interface HistoryState {
    origemRegistroMissao?: string;
  }
}

export interface PresetRegistroAtividade {
  tipoId?: string | undefined;
  missaoId?: string | undefined;
  dadosSecundarios?: boolean;
  rascunho?: AtividadeRegistrada;
}

export interface RegistroAtividadeCtx {
  abrir: (preset?: PresetRegistroAtividade) => void;
  abrirMissao: (missaoId?: string, dadosSecundarios?: boolean) => void;
}

export function cadastroIniciadoPorMissao(state: unknown, missaoId: string): boolean {
  if (typeof state !== "object" || state === null) return false;
  return (state as Record<string, unknown>)["origemRegistroMissao"] === missaoId;
}

export const RegistroAtividadeContext = createContext<RegistroAtividadeCtx | null>(null);

export function useRegistroAtividade() {
  const ctx = useContext(RegistroAtividadeContext);
  if (!ctx)
    throw new Error("useRegistroAtividade precisa estar dentro de RegistroAtividadeProvider");
  return ctx;
}
