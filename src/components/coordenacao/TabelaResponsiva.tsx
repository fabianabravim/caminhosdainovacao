import type { KeyboardEvent, ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export type ColunaTabelaResponsiva<T> = {
  id: string;
  rotulo: string;
  render: (linha: T, indice: number) => ReactNode;
  alinhamento?: "esquerda" | "direita";
};

function valorApagadoSeZero(valor: ReactNode) {
  const textoZero = typeof valor === "string" && /^0(?:\s+(?:pts?|registros?|conectores?))?$/i.test(valor.trim());
  return typeof valor === "number" && valor === 0 || textoZero
    ? <span className="text-muted-foreground">{valor}</span>
    : valor;
}

function ativarComTeclado(evento: KeyboardEvent<HTMLElement>, ativar: () => void) {
  if (evento.key === "Enter" || evento.key === " ") {
    evento.preventDefault();
    ativar();
  }
}

/** Mantém a tabela em desktop e apresenta todos os seus campos como cartão em mobile. */
export function TabelaResponsiva<T>({
  rotulo,
  linhas,
  colunas,
  chave,
  linhaAriaLabel,
  aoAtivarLinha,
  vazia,
  mostrarEstadoVazio = true,
}: {
  rotulo: string;
  linhas: readonly T[];
  colunas: readonly ColunaTabelaResponsiva<T>[];
  chave: (linha: T, indice: number) => string;
  linhaAriaLabel?: (linha: T) => string;
  aoAtivarLinha?: (linha: T) => void;
  vazia?: ReactNode;
  mostrarEstadoVazio?: boolean;
}) {
  const titulo = colunas[0];
  if (!titulo) return null;

  return <>
    <div data-testid="tabela-responsiva-desktop" className="hidden min-w-0 overflow-x-auto rounded-2xl border border-border md:block">
      <table className="w-full min-w-[760px] table-auto text-left text-sm">
        <caption className="sr-only">{rotulo}</caption>
        <thead className="border-b bg-secondary/40 text-xs text-muted-foreground">
          <tr>{colunas.map((coluna) => <th key={coluna.id} scope="col" className={`break-words px-3 py-3 font-semibold ${coluna.alinhamento === "direita" ? "text-right" : "text-left"}`}>{coluna.rotulo}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">
          {linhas.map((linha, indice) => {
            const ativar = aoAtivarLinha ? () => aoAtivarLinha(linha) : undefined;
            return <tr
              key={chave(linha, indice)}
              className={`align-top ${ativar ? "cursor-pointer transition-colors hover:bg-secondary/40 focus-visible:bg-secondary/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-ring" : ""}`}
              {...(ativar ? { tabIndex: 0, "aria-label": linhaAriaLabel?.(linha), onClick: ativar, onKeyDown: (evento: KeyboardEvent<HTMLTableRowElement>) => ativarComTeclado(evento, ativar) } : {})}
            >
              {colunas.map((coluna, indiceColuna) => <td key={coluna.id} className={`min-w-0 break-words px-3 py-3 ${coluna.alinhamento === "direita" ? "text-right tabular-nums" : "text-left"} ${indiceColuna === 0 ? "font-medium" : ""}`}>
                {valorApagadoSeZero(coluna.render(linha, indice))}
                {ativar && indiceColuna === 0 ? <ChevronRight className="ml-1 inline h-4 w-4" aria-hidden="true" /> : null}
              </td>)}
            </tr>;
          })}
        </tbody>
      </table>
      {mostrarEstadoVazio && linhas.length === 0 ? vazia ?? <p className="p-4 text-sm text-muted-foreground">Nenhum registro disponível.</p> : null}
    </div>

    <div data-testid="tabela-responsiva-cartoes" className="min-w-0 space-y-3 md:hidden" aria-label={`${rotulo} em cartões`}>
      {linhas.map((linha, indice) => {
        const ativar = aoAtivarLinha ? () => aoAtivarLinha(linha) : undefined;
        const conteudo = <>
          <h3 className="flex min-w-0 items-start justify-between gap-2 break-words text-base font-semibold leading-snug"><span className="min-w-0 break-words">{valorApagadoSeZero(titulo.render(linha, indice))}</span>{ativar ? <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : null}</h3>
          <dl className="mt-2 grid min-w-0 grid-cols-2 gap-2 text-sm">
            {colunas.slice(1).map((coluna) => <div key={coluna.id} className="min-w-0 break-words">
              <dt className="text-xs text-muted-foreground">{coluna.rotulo}</dt>
              <dd className={`mt-0.5 break-words ${coluna.alinhamento === "direita" ? "tabular-nums" : ""}`}>{valorApagadoSeZero(coluna.render(linha, indice))}</dd>
            </div>)}
          </dl>
        </>;
        return <article
          key={chave(linha, indice)}
          className={`min-w-0 rounded-xl border border-border bg-surface p-4 ${ativar ? "cursor-pointer transition-colors hover:bg-secondary/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" : ""}`}
          {...(ativar ? { role: "link" as const, tabIndex: 0, "aria-label": linhaAriaLabel?.(linha), onClick: ativar, onKeyDown: (evento: KeyboardEvent<HTMLElement>) => ativarComTeclado(evento, ativar) } : {})}
        >{conteudo}</article>;
      })}
      {mostrarEstadoVazio && linhas.length === 0 ? <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{vazia ?? "Nenhum registro disponível."}</div> : null}
    </div>
  </>;
}
